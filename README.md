# VPS code backups

Original readable source and its history remain on main, unchanged.
This branch contains an encrypted Restic repository of deployed executable CODE ONLY.
No database, uploads, .env, runtime environment, TLS keys, or service credentials are included.
Only dist JavaScript/CSS/HTML/source maps and package manifests are selected.
Use the separately held RESTIC_PASSWORD: restic -r runtime-restic snapshots; restic -r runtime-restic restore latest --target /safe/isolated/path.
Full application assets, dependencies, DB and server configuration are in the separate encrypted R2 backup.
Backups: Asia/Seoul 00:00 and 12:00. No force pushes or retention pruning.
