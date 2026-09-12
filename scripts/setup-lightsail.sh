#!/usr/bin/env bash
set -euo pipefail

if [[ $EUID -eq 0 ]]; then
  echo "root가 아닌 Ubuntu 사용자로 실행하세요: bash scripts/setup-lightsail.sh"
  exit 1
fi

read -rp "생성할 PostgreSQL DB 이름 [vora_market]: " DB_NAME
DB_NAME=${DB_NAME:-vora_market}
read -rp "생성할 PostgreSQL 사용자 [vora_app]: " DB_USER
DB_USER=${DB_USER:-vora_app}
read -rsp "DB 사용자 비밀번호: " DB_PASSWORD
echo

if [[ ! "$DB_NAME" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] ||
   [[ ! "$DB_USER" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] ||
   [[ -z "$DB_PASSWORD" || "$DB_PASSWORD" == *"'"* ]]; then
  echo "DB 이름/사용자는 영문·숫자·밑줄만, 비밀번호는 비어 있지 않고 작은따옴표를 포함하지 않아야 합니다."
  exit 1
fi

sudo apt-get update
sudo apt-get install -y postgresql postgresql-contrib postgresql-client nginx curl ca-certificates

if ! command -v node >/dev/null || [[ "$(node -p 'Number(process.versions.node.split(\".\")[0])')" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

sudo npm install -g pm2
sudo systemctl enable --now postgresql nginx

ROLE_EXISTS=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'")
if [[ "$ROLE_EXISTS" != "1" ]]; then
  sudo -u postgres psql -c "CREATE ROLE \"$DB_USER\" LOGIN PASSWORD '$DB_PASSWORD';"
else
  sudo -u postgres psql -c "ALTER ROLE \"$DB_USER\" WITH LOGIN PASSWORD '$DB_PASSWORD';"
fi

DB_EXISTS=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'")
if [[ "$DB_EXISTS" != "1" ]]; then
  sudo -u postgres createdb -O "$DB_USER" "$DB_NAME"
fi
sudo -u postgres psql -c "ALTER DATABASE \"$DB_NAME\" OWNER TO \"$DB_USER\";"

sudo cp deploy/lightsail/vora-market.nginx.conf /etc/nginx/sites-available/vora-market
sudo ln -sfn /etc/nginx/sites-available/vora-market /etc/nginx/sites-enabled/vora-market
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

echo
echo "기본 서버 구성이 완료되었습니다."
echo "DATABASE_URL=postgresql://$DB_USER:REDACTED_CONFIGURE_EXTERNAL_SECRET@localhost:5432/$DB_NAME"
echo "비밀번호를 포함한 실제 접속 문자열은 화면이나 저장소에 공개하지 마세요."