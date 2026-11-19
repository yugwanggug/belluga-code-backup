"""Two concurrent, bounded backups. Git holds encrypted CODE ONLY, never DB/env."""
import concurrent.futures
import datetime
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request

from snapshot_helpers import file_sha256, run_bounded, service_state

BASE = Path("/opt/multibank-backup")
STATE = Path("/var/lib/multibank-backup")
BRANCH = "vps-code-backups"
REPO = "git@github.com:yugwanggug/belluga-code-backup.git"

class BackupFailure(RuntimeError):
    def __init__(self, safe_code):
        self.safe_code = safe_code
        super().__init__(safe_code)


def r2_failure_code(output):
    """Only fixed classifications may leave private subprocess output."""
    reasons = {
        "Required restoration configuration is missing": "r2_missing_required_configuration",
        "Existing encrypted backup repository is unavailable": "r2_repository_unavailable",
        "Insufficient temporary disk space": "r2_insufficient_disk_space",
        "Consistent database dump failed; details kept private": "r2_database_dump_failed",
        "Restic backup failed (exit 1)": "r2_upload_failed",
        "Restic backup failed (exit 3)": "r2_incomplete_source_read",
    }
    stages = {
        "target_verified", "verified_backup_tool",
        "private_encrypted_repository_ready", "consistent_database_dump_ready",
        "encrypted_snapshot_uploaded",
    }
    stage = None
    for line in output.splitlines():
        try:
            event = json.loads(line)
        except (ValueError, TypeError):
            continue
        if not isinstance(event, dict):
            continue
        if event.get("event") == "backup_failed":
            reason = event.get("reason")
            if isinstance(reason, str) and reason in reasons:
                return reasons[reason]
        if event.get("event") in stages:
            stage = event["event"]
    return "r2_failed_after_" + stage if stage else "r2_backup_failed"


def slot_at(now):
    day = int(now // 86400) * 86400
    return day + 54000 if now >= day + 54000 else day + 10800 if now >= day + 10800 else day - 32400

def report(config, path, data):
    for attempt in range(3):
        try:
            request = urllib.request.Request(config["monitor_url"] + path,
                data=json.dumps(data).encode(), headers={
                    "Authorization": "Bearer " + config["report_token"],
                    "Content-Type": "application/json",
                     "User-Agent": "multibank-backup/1.0",
                })
            with urllib.request.urlopen(request, timeout=15) as response:
                return json.load(response)
        except Exception:
            time.sleep(attempt + 1)
    return None

def execution_hashes(app):
    paths = sorted(p for p in (app / "dist").rglob("*") if p.is_file()
                   and p.suffix.lower() in {".js", ".cjs", ".mjs", ".css", ".html", ".map"})
    if not paths or not (app / "dist/index.cjs").is_file():
        raise RuntimeError("Missing deployed executable code")
    return {str(path.relative_to(app)): file_sha256(path) for path in paths}

def git_backup(config, work):
    target = config["target"]
    app = Path(target["application_directory"])
    hashes = execution_hashes(app)
    code = work / "code"
    code.mkdir(mode=0o700)
    total = 0
    for relative in hashes:
        source = app / relative
        if source.is_symlink() or any(part in {"uploads", "backups", "logs", "node_modules"} for part in source.parts):
            raise RuntimeError("Unexpected executable location")
        total += source.stat().st_size
        if total > 256 * 1024 * 1024:
            raise RuntimeError("Code staging exceeds safety limit")
        destination = code / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, destination)
    for name in ("package.json", "package-lock.json"):
        if (app / name).is_file() and not (app / name).is_symlink():
            shutil.copyfile(app / name, code / name)
    if hashes != execution_hashes(app):
        raise RuntimeError("Deployment changed while copying code")
    (code / "code-checksums.json").write_text(json.dumps(hashes, indent=2))
    repo = STATE / "github"
    repo.mkdir(mode=0o700, exist_ok=True)
    env = os.environ.copy()
    env.update({
        "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": "/dev/null",
        "GIT_SSH_COMMAND": "ssh -i /root/.ssh/multibank_git_backup_ed25519 "
            "-o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes "
            "-o UserKnownHostsFile=/root/.ssh/multibank_github_known_hosts -o ConnectTimeout=15",
        "RESTIC_PASSWORD": config["credentials"]["RESTIC_PASSWORD"],
        "RESTIC_CACHE_DIR": str(work / "git-cache"), "GOMAXPROCS": "1",
    })
    def command(args, cwd=repo, timeout=600):
        proc = run_bounded(args, cwd=cwd, env=env, stdout=subprocess.PIPE,
                           stderr=subprocess.PIPE, text=True, timeout=timeout)
        if proc.returncode:
            raise RuntimeError("Encrypted code backup command failed")
        return proc.stdout.strip()
    if not (repo / ".git").exists():
        if any(repo.iterdir()):
            raise RuntimeError("Refusing to modify an unrecognized directory")
        command(["git", "init", "--initial-branch=" + BRANCH])
        command(["git", "remote", "add", "origin", REPO])
    if command(["git", "remote", "get-url", "origin"]) != REPO:
        raise RuntimeError("GitHub repository identity mismatch")
    command(["git", "config", "gc.auto", "0"])
    command(["git", "config", "user.name", "MultiBank Backup"])
    command(["git", "config", "user.email", "backup@multibank.invalid"])
    remote = command(["git", "ls-remote", "origin", "refs/heads/" + BRANCH])
    if remote:
        # Only our private cache is reset; no application files or remote history.
        command(["git", "fetch", "--no-tags", "origin", BRANCH])
        command(["git", "reset", "--hard", "FETCH_HEAD"])
    encrypted = repo / "runtime-restic"
    restic = str(BASE / "restic")
    if not (encrypted / "config").exists():
        if encrypted.exists() and any(encrypted.iterdir()):
            raise RuntimeError("Unknown encrypted code repository")
        command([restic, "-r", str(encrypted), "init", "--repository-version", "2"])
    command([restic, "-r", str(encrypted), "unlock"])
    raw = command([restic, "-r", str(encrypted), "backup", "--json",
                   "--tag", "code-only", str(code)])
    summaries = [json.loads(line) for line in raw.splitlines() if line.startswith("{")]
    summary = next(item for item in reversed(summaries) if item.get("message_type") == "summary")
    snapshot = summary["snapshot_id"]
    command([restic, "-r", str(encrypted), "check"])
    (repo / "README.md").write_text(
        "# VPS code backups\n\nOriginal readable source and its history remain on main, unchanged.\n"
        "This branch contains an encrypted Restic repository of deployed executable CODE ONLY.\n"
        "No database, uploads, .env, runtime environment, TLS keys, or service credentials are included.\n"
        "Only dist JavaScript/CSS/HTML/source maps and package manifests are selected.\n"
        "Use the separately held RESTIC_PASSWORD: restic -r runtime-restic snapshots; "
        "restic -r runtime-restic restore latest --target /safe/isolated/path.\n"
        "Full application assets, dependencies, DB and server configuration are in the separate encrypted R2 backup.\n"
        "Backups: Asia/Seoul 00:00 and 12:00. No force pushes or retention pruning.\n"
    )
    automation = repo / "automation"
    automation.mkdir(exist_ok=True)
    for name in ("runner.py", "remote_backup.py", "snapshot_helpers.py", "watchdog.mjs", "install.py", "RECOVERY.md"):
        shutil.copyfile(BASE / name, automation / name)
    command(["git", "add", "--", "runtime-restic", "README.md", "automation"])
    command(["git", "commit", "-m", "Encrypted VPS code backup " +
             datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")])
    command(["git", "push", "origin", "HEAD:refs/heads/" + BRANCH])
    commit = command(["git", "rev-parse", "HEAD"])
    verified = command(["git", "ls-remote", "origin", "refs/heads/" + BRANCH]).split()[0]
    if verified != commit:
        raise RuntimeError("GitHub upload verification failed")
    return {"commit": commit, "code_snapshot": snapshot,
            "code_sha256": hashes["dist/index.cjs"], "code_files": len(hashes)}

def r2_backup(config, work):
    target = dict(config["target"])
    app = Path(target["application_directory"])
    hashes = execution_hashes(app)
    # Accept future legitimate builds on the same verified server, not one frozen hash.
    target["verified_execution_hashes"] = hashes
    payload = {"target": target, "credentials": config["credentials"],
               "require_existing_repository": True,
               "restic_release": config["restic_release"],
               "recovery_document": (BASE / "RECOVERY.md").read_text()}
    code = (BASE / "snapshot_helpers.py").read_text() + "\n" + (BASE / "remote_backup.py").read_text()
    bootstrap = "import json,sys; INPUT=json.loads(sys.stdin.readline()); exec(compile(sys.stdin.read(),'backup-runner','exec'))"
    proc = run_bounded(["python3", "-c", bootstrap],
        input=json.dumps(payload) + "\n" + code, stdout=subprocess.PIPE,
        stderr=subprocess.PIPE, text=True, timeout=1200)
    if proc.returncode:
        raise BackupFailure(r2_failure_code(proc.stdout))
    events = [json.loads(line) for line in proc.stdout.splitlines() if line.startswith("{")]
    receipt = next(item["receipt"] for item in events
                   if item.get("event") == "ready_for_isolated_database_restore")
    if hashes != execution_hashes(app):
        raise RuntimeError("Deployment changed during R2 backup")
    (STATE / "r2-receipt.json").write_text(json.dumps(receipt, indent=2))
    return receipt

def main():
    os.umask(0o077)
    config = json.loads(Path("/etc/multibank-backup/config.json").read_text())
    target = config["target"]
    if os.uname().nodename != target["expected_hostname"]:
        raise RuntimeError("Server identity mismatch")
    if target.get("machine_identity_sha256") and hashlib.sha256(
            Path("/etc/machine-id").read_bytes()).hexdigest() != target["machine_identity_sha256"]:
        raise RuntimeError("Server machine identity mismatch")
    if "--retry-reports" in sys.argv:
        for outbox in STATE.glob("report-*.json"):
            if report(config, "/report", json.loads(outbox.read_text())):
                outbox.unlink(missing_ok=True)
        return 0
    before = service_state(target["service_unit"])
    pid = before.get("MainPID", "")
    if before.get("ActiveState") != "active" or not pid.isdecimal() or Path(os.readlink(f"/proc/{pid}/cwd")) != Path(target["application_directory"]):
        raise RuntimeError("Application identity mismatch")
    disk = shutil.disk_usage("/var/tmp")
    if disk.free < max(2 * 1024**3, disk.total // 10) + 768 * 1024**2:
        raise RuntimeError("Insufficient staging disk space")
    STATE.mkdir(mode=0o700, exist_ok=True)
    lock = (STATE / "run.lock").open("a")
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    now = time.time()
    test = "--test" in sys.argv
    slot = int(now * 1000) if test else slot_at(now) * 1000
    run_id = "manual-" + str(int(now))
    common = {"slot": slot, "test": test, "run_id": run_id}
    barrier = threading.Barrier(2)
    results = {}
    started = {}
    work = Path(tempfile.mkdtemp(prefix="multibank-code-", dir="/var/tmp"))
    def run_job(job, function):
        barrier.wait(timeout=30)
        started[job] = time.monotonic()
        report(config, "/report", {**common, "job": job, "status": "running"})
        try:
            results[job] = {"status": "success", "receipt": function(config, work)}
        except Exception as error:
            # Never send command errors, DB contents, filenames, or credentials.
            code = error.safe_code if isinstance(error, BackupFailure) else "backup_job_failed"
            results[job] = {"status": "failed", "error_code": code}
            print(json.dumps({"event": "backup_job_failed", "job": job,
                              "error_code": code}), flush=True)
        payload = {**common, "job": job, "status": results[job]["status"]}
        delivered = report(config, "/report", payload)
        outbox = STATE / ("report-" + str(slot) + "-" + job + ".json")
        if delivered:
            outbox.unlink(missing_ok=True)
        else:
            outbox.write_text(json.dumps(payload))
    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(run_job, "github", git_backup), pool.submit(run_job, "r2", r2_backup)]
            for future in futures:
                future.result()
        unchanged = service_state(target["service_unit"]) == before
        result = {"slot": slot, "test": test, "jobs": results,
                  "start_difference_ms": abs(started["github"] - started["r2"]) * 1000,
                  "production_service_unchanged": unchanged}
        (STATE / "last-run.json").write_text(json.dumps(result, indent=2))
        print(json.dumps({"jobs": {key: value["status"] for key, value in results.items()},
                          "start_difference_ms": result["start_difference_ms"],
                          "production_service_unchanged": unchanged}), flush=True)
        return 0 if unchanged and all(item["status"] == "success" for item in results.values()) else 1
    finally:
        shutil.rmtree(work)

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception:
        print('{"backup_runner_failed":true}', flush=True)
        raise SystemExit(1)