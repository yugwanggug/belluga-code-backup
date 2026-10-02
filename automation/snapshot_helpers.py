"""Helpers embedded in the remote runner. Queries production only read-only."""
import json
import os
from pathlib import Path
import subprocess
import signal
import threading

ACTIVE_GROUPS = set()
ACTIVE_LOCK = threading.Lock()
DISK_ABORT = threading.Event()


def terminate_group(pid):
    try:
        os.killpg(pid, signal.SIGTERM)
    except ProcessLookupError:
        pass


def run_bounded(args, timeout=180, input=None, **kwargs):
    if DISK_ABORT.is_set():
        raise RuntimeError("Backup cancelled to preserve production disk headroom")
    if input is not None:
        kwargs["stdin"] = subprocess.PIPE
    child = subprocess.Popen(args, start_new_session=True, **kwargs)
    with ACTIVE_LOCK:
        ACTIVE_GROUPS.add(child.pid)
    try:
        try:
            stdout, stderr = child.communicate(input=input, timeout=timeout)
        except subprocess.TimeoutExpired:
            terminate_group(child.pid)
            try:
                child.communicate(timeout=5)
            except subprocess.TimeoutExpired:
                os.killpg(child.pid, signal.SIGKILL)
                child.communicate(timeout=5)
            raise RuntimeError("Backup subprocess exceeded its safety deadline")
        if DISK_ABORT.is_set():
            raise RuntimeError("Backup cancelled to preserve production disk headroom")
        return subprocess.CompletedProcess(args, child.returncode, stdout, stderr)
    finally:
        with ACTIVE_LOCK:
            ACTIVE_GROUPS.discard(child.pid)


def sql_literal(value):
    return "'" + value.replace("'", "''") + "'"


def sql_identifier(value):
    return '"' + value.replace('"', '""') + '"'


def table_count_sql(tables):
    if not tables:
        return "SELECT '[]'::json"
    parts = []
    for table in tables:
        label = table["schema"] + "." + table["table"]
        qualified = sql_identifier(table["schema"]) + "." + sql_identifier(table["table"])
        parts.append(
            f"SELECT {sql_literal(label)} AS table_key, count(*) AS rows FROM {qualified}"
        )
    return "SELECT json_agg(t ORDER BY table_key)::jsonb::text FROM (" + " UNION ALL ".join(parts) + ") t"


def stream_content_hashes(holder, tables):
    """Hash fixed-size row digests incrementally; no whole-table string aggregate."""
    import hashlib
    import re
    hashes = {}
    for table in tables:
        qualified = sql_identifier(table["schema"]) + "." + sql_identifier(table["table"])
        marker = "__END_TABLE_HASH__"
        sql = (
            f"COPY (SELECT md5(row_to_json(t)::text) FROM {qualified} t "
            'ORDER BY md5(row_to_json(t)::text) COLLATE "C") TO STDOUT; '
            f"SELECT '{marker}';\n"
        )
        holder.stdin.write(sql)
        holder.stdin.flush()
        digest = hashlib.sha256()
        while True:
            line = holder.stdout.readline()
            if line.strip() == marker:
                break
            if not re.fullmatch(r"[a-f0-9]{32}\n", line):
                raise RuntimeError("Private row-digest stream failed")
            digest.update(line.encode("ascii"))
        hashes[table["schema"] + "." + table["table"]] = digest.hexdigest()
    return hashes


def make_consistent_dump(database, directory):
    error_log = (directory / "pg-dump-errors.log").open("wb")
    holder = subprocess.Popen(
        ["runuser", "-u", "postgres", "--", "psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1",
         "-d", database],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=error_log, text=True,
        start_new_session=True,
    )
    with ACTIVE_LOCK:
        ACTIVE_GROUPS.add(holder.pid)
    total_deadline = threading.Timer(240, lambda: terminate_group(holder.pid))
    total_deadline.daemon = True
    total_deadline.start()
    def query(sql):
        holder.stdin.write(sql + ";\n")
        holder.stdin.flush()
        result = holder.stdout.readline().strip()
        if not result:
            raise RuntimeError("Read-only snapshot query failed; details kept private")
        return result
    try:
        holder.stdin.write("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\n")
        holder.stdin.write("SET LOCAL TimeZone='UTC'; SET LOCAL DateStyle='ISO, YMD'; "
                           "SET LOCAL extra_float_digits=3;\n")
        holder.stdin.write("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s'; "
                           "SET LOCAL idle_in_transaction_session_timeout='240s';\n")
        holder.stdin.flush()
        snapshot = query("SELECT pg_export_snapshot()")
        import re
        if not re.fullmatch(r"[0-9A-Fa-f]+-[0-9A-Fa-f]+-\d+", snapshot):
            raise RuntimeError("Unexpected exported snapshot identifier")
        tables = json.loads(query(
            "SELECT COALESCE(json_agg(json_build_object('schema', schemaname, 'table', tablename)"
            " ORDER BY schemaname, tablename), '[]'::json)::jsonb::text FROM pg_tables "
            "WHERE schemaname='public'"
        ))
        counts = json.loads(query(table_count_sql(tables)))
        content_hashes = stream_content_hashes(holder, tables)
        for item in counts:
            item["content_sha256"] = content_hashes[item["table_key"]]
        with (directory / "database.dump").open("wb") as output:
            dumped = run_bounded(
                ["runuser", "-u", "postgres", "--", "pg_dump", "-Fc", "-d", database,
                 "--snapshot", snapshot, "--lock-wait-timeout=10s"],
                stdout=output, stderr=error_log,
                timeout=180,
            )
        if dumped.returncode:
            raise RuntimeError("Consistent database dump failed; details kept private")
        (directory / "table-counts.json").write_text(json.dumps(
            {"tables": tables, "counts": counts}, indent=2
        ))
        holder.stdin.write("COMMIT;\n")
        holder.stdin.close()
        holder.wait(timeout=15)
        if holder.returncode:
            raise RuntimeError("Read-only snapshot transaction failed to close")
        return len(tables)
    finally:
        total_deadline.cancel()
        if holder.poll() is None:
            terminate_group(holder.pid)
            holder.wait(timeout=15)
        with ACTIVE_LOCK:
            ACTIVE_GROUPS.discard(holder.pid)
        error_log.close()
        # Error output can contain sensitive DB details: do not print or upload it.
        (directory / "pg-dump-errors.log").unlink(missing_ok=True)


def service_state(unit):
    proc = subprocess.run(
        ["systemctl", "show", unit, "-p", "ActiveState", "-p", "MainPID"],
        capture_output=True, text=True, check=True,
    )
    return dict(line.split("=", 1) for line in proc.stdout.splitlines() if "=" in line)


def file_sha256(path):
    import hashlib
    digest = hashlib.sha256()
    with Path(path).open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()