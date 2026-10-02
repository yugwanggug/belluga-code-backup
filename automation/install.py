"""Install only isolated backup files/units. Secrets arrive privately on stdin."""
import bz2
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import urllib.request

payload = json.load(sys.stdin)
assert os.uname().nodename == payload["target"]["expected_hostname"]
os.umask(0o077)
base = Path("/opt/multibank-backup")
config_dir = Path("/etc/multibank-backup")
state = Path("/var/lib/multibank-backup")
for directory in (base, config_dir, state):
    directory.mkdir(mode=0o700, exist_ok=True)
    directory.chmod(0o700)
for name, content in payload["files"].items():
    if "/" in name:
        raise SystemExit("Invalid backup filename")
    (base / name).write_text(content)
    (base / name).chmod(0o600)
tool = payload["restic_release"]
with urllib.request.urlopen(tool["checksums_url"], timeout=40) as response:
    checksums = response.read().decode()
expected = next(line.split()[0] for line in checksums.splitlines()
                if line.split()[-1].lstrip("*") == tool["binary_filename"])
with urllib.request.urlopen(tool["binary_url"], timeout=90) as response:
    compressed = response.read()
assert hashlib.sha256(compressed).hexdigest() == expected
(base / "restic").write_bytes(bz2.decompress(compressed))
(base / "restic").chmod(0o700)
config = {key: value for key, value in payload.items() if key != "files"}
(config_dir / "config.json").write_text(json.dumps(config))
(config_dir / "config.json").chmod(0o600)
service = """[Unit]
Description=MultiBank concurrent GitHub code and encrypted R2 backups
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 /opt/multibank-backup/runner.py
TimeoutStartSec=25min
KillMode=control-group
Nice=19
CPUQuota=50%
IOWeight=10
MemoryMax=512M
UMask=0077
"""
timer = """[Unit]
Description=MultiBank backup at KST midnight and noon

[Timer]
OnCalendar=*-*-* 00,12:00:00 Asia/Seoul
AccuracySec=1s
RandomizedDelaySec=0
Persistent=true
Unit=multibank-backup.service

[Install]
WantedBy=timers.target
"""
unit_dir = Path("/etc/systemd/system")
for name, content in (("multibank-backup.service", service), ("multibank-backup.timer", timer)):
    path = unit_dir / name
    if path.exists() and "MultiBank" not in path.read_text():
        raise SystemExit("Refusing to overwrite an unrelated unit")
    path.write_text(content)
retry_service = """[Unit]
Description=MultiBank retry failed backup result reports
[Service]
Type=oneshot
ExecStart=/usr/bin/python3 /opt/multibank-backup/runner.py --retry-reports
TimeoutStartSec=3min
Nice=19
MemoryMax=128M
UMask=0077
"""
retry_timer = """[Unit]
Description=MultiBank retry result delivery every five minutes (not another backup)
[Timer]
OnBootSec=5min
OnUnitActiveSec=5min
Unit=multibank-backup-report.service
[Install]
WantedBy=timers.target
"""
for name, content in (("multibank-backup-report.service", retry_service),
                      ("multibank-backup-report.timer", retry_timer)):
    path = unit_dir / name
    if path.exists() and "MultiBank" not in path.read_text():
        raise SystemExit("Unrelated report unit")
    path.write_text(content)
subprocess.run(["systemd-analyze", "calendar", "*-*-* 00,12:00:00 Asia/Seoul"],
               check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
subprocess.run(["systemctl", "daemon-reload"], check=True)
print('{"backup_files_installed":true,"timer_not_enabled_yet":true}')