"""One-shot encrypted backup. Credentials arrive via encrypted SSH stdin only."""
import bz2
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import urllib.request
from urllib.parse import urlsplit
import threading

WORK_DIRECTORY = None
GUARD_STOP = threading.Event()
GUARD_THREAD = None


def emit(event, **fields):
    print(json.dumps({"event": event, **fields}), flush=True)


def main():
    global WORK_DIRECTORY, GUARD_THREAD
    os.umask(0o077)
    target = INPUT["target"]
    credentials = INPUT["credentials"]
    if os.uname().nodename != target["expected_hostname"]:
        raise RuntimeError("Target hostname mismatch")
    if target.get("machine_identity_sha256") and file_sha256(
            Path("/etc/machine-id")) != target["machine_identity_sha256"]:
        raise RuntimeError("Target machine identity mismatch")
    app = Path(target["application_directory"])
    before = service_state(target["service_unit"])
    if before.get("ActiveState") != "active":
        raise RuntimeError("Target application is not active")
    pid = before.get("MainPID", "")
    if not pid.isdecimal() or Path(os.readlink(f"/proc/{pid}/cwd")) != app:
        raise RuntimeError("Running application directory mismatch")
    process_environment = dict(
        item.split(b"=", 1) for item in Path(f"/proc/{pid}/environ").read_bytes().split(b"\0")
        if b"=" in item
    )
    database_url = urlsplit(process_environment.get(b"DATABASE_URL", b"").decode())
    if (
        database_url.hostname not in {"127.0.0.1", "localhost", "::1"}
        or database_url.path.lstrip("/") != target["database"]
    ):
        raise RuntimeError("Running database target mismatch")
    for relative, expected in target["verified_execution_hashes"].items():
        if file_sha256(app / relative) != expected:
            raise RuntimeError("Deployed build changed; no backup was started")
    paths = [str(app), *target["restoration_paths"]]
    if not all(Path(path).exists() for path in paths):
        raise RuntimeError("Required restoration configuration is missing")
    disk = shutil.disk_usage("/var/tmp")
    size_query = subprocess.run(
        ["runuser", "-u", "postgres", "--", "psql", "-X", "-qAt", "-d", target["database"],
         "-c", "SELECT pg_database_size(current_database())"],
        capture_output=True, text=True, timeout=15, check=True,
    )
    database_size = int(size_query.stdout.strip())
    staging_budget = database_size * 3 + 256 * 1024 * 1024
    reserved_headroom = max(2 * 1024 * 1024 * 1024, disk.total // 10)
    if disk.free < staging_budget + reserved_headroom:
        raise RuntimeError("Insufficient temporary disk space")

    work = Path(tempfile.mkdtemp(prefix="multibank-recovery-", dir="/var/tmp"))
    WORK_DIRECTORY = work
    def guard_disk():
        while not GUARD_STOP.wait(1):
            if shutil.disk_usage("/var/tmp").free < reserved_headroom:
                DISK_ABORT.set()
                with ACTIVE_LOCK:
                    groups = tuple(ACTIVE_GROUPS)
                for group in groups:
                    terminate_group(group)
                return
    GUARD_THREAD = threading.Thread(target=guard_disk, daemon=True)
    GUARD_THREAD.start()
    metadata = work / "metadata"
    metadata.mkdir(mode=0o700)
    emit("target_verified", service_pid=int(pid))
    tool = INPUT["restic_release"]
    checksums = urllib.request.urlopen(tool["checksums_url"], timeout=40).read().decode()
    matches = [line.split()[0] for line in checksums.splitlines()
               if line.split() and line.split()[-1].lstrip("*") == tool["binary_filename"]]
    if len(matches) != 1 or not re.fullmatch(r"[a-f0-9]{64}", matches[0]):
        raise RuntimeError("Official Restic checksum missing")
    compressed = urllib.request.urlopen(tool["binary_url"], timeout=90).read()
    if hashlib.sha256(compressed).hexdigest() != matches[0]:
        raise RuntimeError("Restic release checksum mismatch")
    binary = work / "restic"
    binary.write_bytes(bz2.decompress(compressed))
    binary.chmod(0o700)
    del compressed
    emit("verified_backup_tool", version=tool["version"])

    environment = os.environ.copy()
    environment.update({
        "AWS_ACCESS_KEY_ID": credentials["R2_ACCESS_KEY_ID"],
        "AWS_SECRET_ACCESS_KEY": credentials["R2_SECRET_ACCESS_KEY"],
        "RESTIC_PASSWORD": credentials["RESTIC_PASSWORD"],
        "RESTIC_REPOSITORY": (
            f"s3:https://{target['cloudflare_account_id']}.r2.cloudflarestorage.com/"
            f"{target['r2_bucket']}/restic"
        ),
        "RESTIC_CACHE_DIR": str(work / "cache"),
        "AWS_DEFAULT_REGION": "auto",
        "GOMAXPROCS": "2",
        "TMPDIR": str(work / "temp"),
    })
    (work / "temp").mkdir(mode=0o700)
    def restic(args, check=True):
        proc = run_bounded([str(binary), *args], env=environment,
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                           text=True, timeout=600)
        if check and proc.returncode:
            # Never leak credential-bearing error messages or source filenames.
            raise RuntimeError(f"Restic {args[0]} failed (exit {proc.returncode})")
        return proc
    # Only this verified target's stale locks; never --remove-all or another repo.
    if INPUT.get("require_existing_repository"):
        restic(["unlock"])
    # Init cannot overwrite an existing repository; scheduled jobs never initialize.
    probe = restic(["snapshots", "--json"], check=False)
    if probe.returncode:
        if INPUT.get("require_existing_repository"):
            raise RuntimeError("Existing encrypted backup repository is unavailable")
        restic(["init", "--repository-version", "2"])
    emit("private_encrypted_repository_ready")

    tables = make_consistent_dump(target["database"], metadata)
    with (metadata / "postgres-roles.sql").open("wb") as output:
        proc = run_bounded(
            ["runuser", "-u", "postgres", "--", "psql", "-X", "-qAt", "-d", target["database"],
             "-c", "SELECT format('CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE "
             "NOREPLICATION PASSWORD %L;',rolname,rolpassword) FROM pg_authid WHERE rolname='vora_app'"],
            stdout=output, stderr=subprocess.DEVNULL,
            timeout=60,
        )
    if proc.returncode:
        raise RuntimeError("PostgreSQL roles dump failed")
    # Actual runtime secrets are included only inside the encrypted backup.
    (metadata / "runtime-environment.json").write_text(json.dumps(
        {k.decode(errors="replace"): v.decode(errors="replace")
         for k, v in process_environment.items()}, indent=2
    ))
    (metadata / "target-and-build.json").write_text(json.dumps(target, indent=2))
    versions = {}
    for command in (["node", "--version"], ["pg_dump", "--version"], ["uname", "-m"]):
        proc = subprocess.run(command, capture_output=True, text=True, check=True)
        versions[command[0]] = proc.stdout.strip()
    (metadata / "runtime-versions.json").write_text(json.dumps(versions, indent=2))
    import pwd
    account = pwd.getpwnam("vora")
    (metadata / "service-account.json").write_text(json.dumps({
        "name": account.pw_name, "uid": account.pw_uid, "gid": account.pw_gid,
        "home": account.pw_dir, "shell": account.pw_shell,
    }, indent=2))
    (metadata / "RECOVERY.md").write_text(INPUT["recovery_document"])
    manifest = {file.name: file_sha256(file) for file in metadata.iterdir() if file.is_file()}
    (metadata / "metadata-checksums.json").write_text(json.dumps(manifest, indent=2))
    emit("consistent_database_dump_ready", tables=tables,
         dump_bytes=(metadata / "database.dump").stat().st_size)

    paths.insert(1, str(metadata))
    timestamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup = restic([
        "backup", "--json", "--tag", "multibank-production",
        "--tag", timestamp, "--exclude", str(app / ".npm"), *paths,
    ])
    summaries = [json.loads(line) for line in backup.stdout.splitlines() if line.startswith("{")]
    summary = next((item for item in reversed(summaries)
                    if item.get("message_type") == "summary"), None)
    if not summary or not re.fullmatch(r"[0-9a-f]{8,64}", summary.get("snapshot_id", "")):
        raise RuntimeError("No successful encrypted backup snapshot was reported")
    snapshot = summary["snapshot_id"]
    emit("encrypted_snapshot_uploaded", snapshot=snapshot,
         files=summary.get("total_files_processed"),
         source_bytes=summary.get("total_bytes_processed"))
    # Full encrypted-data check and restoration run on the independent verifier,
    # not the production filesystem.
    after = service_state(target["service_unit"])
    if after != before:
        raise RuntimeError("Production service state changed during the operation")
    # Return only paths needed for isolated DB testing. Secrets stay inside R2.
    receipt = {
        "snapshot_id": snapshot,
        "metadata_archive_path": str(metadata),
        "database_sha256": manifest["database.dump"],
        "table_counts_sha256": manifest["table-counts.json"],
        "tables": tables,
        "source_bytes": summary.get("total_bytes_processed"),
        "source_files": summary.get("total_files_processed"),
        "restic_repository_version": 2,
        "r2_bucket": target["r2_bucket"],
        "backup_timestamp_utc": timestamp,
        "production_service_unchanged": True,
    }
    emit("ready_for_isolated_database_restore", receipt=receipt)


try:
    main()
except Exception as error:
    # Fixed exception messages only: do not emit exception traces/credentials.
    safe = str(error)
    for value in INPUT.get("credentials", {}).values():
        if value:
            safe = safe.replace(value, "[secret]")
    if isinstance(error, (subprocess.CalledProcessError, OSError)):
        safe = type(error).__name__
    emit("backup_failed", reason=safe[:300])
    raise SystemExit(1)
finally:
    GUARD_STOP.set()
    if GUARD_THREAD is not None:
        GUARD_THREAD.join(timeout=3)
    if WORK_DIRECTORY is not None:
        shutil.rmtree(WORK_DIRECTORY)