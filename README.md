# VORA Markets — AWS Lightsail Ubuntu 배포 안내

이 구성은 별도 Supabase 같은 외부 DB 없이 **한 대의 Lightsail Ubuntu VPS에서 Node.js 앱, PM2, Nginx, PostgreSQL을 함께 운영**합니다.

## 1. Lightsail 인스턴스 준비

1. Ubuntu 인스턴스를 생성하고 고정 IP를 연결합니다.
2. Lightsail 네트워킹 방화벽에서 TCP `22`, `80`, `443`만 엽니다.
3. PostgreSQL `5432`와 앱 내부 포트 `3000`은 외부에 열지 않습니다.
4. SSH로 서버에 접속합니다.

## 2. 코드 내려받기

```bash
sudo apt-get update
sudo apt-get install -y git
git clone https://github.com/salzajebal/voramarket.git
cd voramarket
```

비공개 저장소라면 GitHub 배포 키나 제한된 권한의 토큰을 사용하세요. 토큰을 저장소나 명령 기록에 직접 남기지 마세요.

## 3. 서버와 PostgreSQL 최초 1회 설정

아래 스크립트는 PostgreSQL, PostgreSQL 클라이언트, Node.js 20, Nginx, PM2를 설치하고 로컬 DB/사용자를 생성합니다.

```bash
chmod +x scripts/setup-lightsail.sh scripts/migrate-data.js
bash scripts/setup-lightsail.sh
```

질문에 다음 값을 입력합니다.

- DB 이름: 기본 `vora_market`
- DB 사용자: 기본 `vora_app`
- DB 비밀번호: 길고 무작위인 새 비밀번호

PostgreSQL은 Ubuntu 부팅 시 자동 시작되도록 설정됩니다. DB 포트는 외부에 공개하지 않습니다.

## 4. 앱 환경변수 설정

예시 파일을 복사합니다.

```bash
cp .env.example .env
nano .env
```

최소한 아래 값을 실제 값으로 변경합니다.

```dotenv
DATABASE_URL=postgresql://vora_app:REDACTED_CONFIGURE_EXTERNAL_SECRET@localhost:5432/vora_market
DATABASE_SSL=false
SESSION_SECRET=충분히_긴_무작위_문자열
ADMIN_USERNAME=관리자아이디
ADMIN_PASSWORD=관리자비밀번호
PORT=3000
NODE_ENV=production
```

세션 키는 다음처럼 생성할 수 있습니다.

```bash
openssl rand -hex 48
```

`.env`는 Git에 커밋하지 마세요. 비밀번호에 `@`, `:`, `/`, `#` 같은 문자가 있으면 URL 인코딩해야 합니다.

## 5. 의존성 설치, DB 스키마 생성, 빌드

```bash
npm ci
set -a
source .env
set +a
npm run db:push
npm run build
```

`db:push`는 빈 로컬 DB에 현재 앱 스키마를 생성합니다.

## 6. PM2로 24시간 실행

```bash
set -a
source .env
set +a
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup systemd -u "$USER" --hp "$HOME"
```

마지막 명령이 출력하는 `sudo ...` 명령을 **한 번 더 복사해 실행**한 뒤 다시 저장합니다.

```bash
pm2 save
pm2 status
pm2 logs vora-market --lines 100
```

앱은 `0.0.0.0:${PORT:-3000}`에서 실행되고 Nginx가 외부 HTTP 요청과 WebSocket을 전달합니다.

## 7. 배포 확인

```bash
sudo systemctl status postgresql --no-pager
sudo systemctl status nginx --no-pager
pm2 status
curl -I http://127.0.0.1:3000
curl -I http://localhost
```

도메인을 연결한 후에는 Certbot으로 HTTPS를 설정하는 것을 권장합니다.

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d example.com -d www.example.com
```

## 8. 원하는 시점에 기존 DB 데이터를 수동 이전

이 작업은 앱 시작 시 자동 실행되지 않습니다. `node scripts/migrate-data.js`를 직접 실행할 때만 동작합니다.

주의: 이전 작업은 **로컬 대상 DB의 기존 스키마와 데이터를 원본 DB 내용으로 교체**합니다. 먼저 Lightsail 스냅샷이나 `pg_dump` 백업을 만드세요.

### 8-1. 앱 중지 및 대상 DB 백업

```bash
pm2 stop vora-market
set -a
source .env
set +a
mkdir -p "$HOME/db-backups"
pg_dump --format=custom --file "$HOME/db-backups/before-migration-$(date +%F-%H%M).dump" "$DATABASE_URL"
```

### 8-2. 원본 DB에서 로컬 DB로 이전

원본 접속 문자열은 명령 기록에 직접 적지 말고 현재 셸에서 안전하게 입력합니다.

```bash
read -rsp "원본 DB URL: " SOURCE_DATABASE_URL
echo
export SOURCE_DATABASE_URL
export MIGRATION_CONFIRM=YES
node scripts/migrate-data.js
unset SOURCE_DATABASE_URL MIGRATION_CONFIRM
```

스크립트는 다음 순서로만 실행됩니다.

1. `SOURCE_DATABASE_URL`의 원본 PostgreSQL을 임시 custom dump로 추출
2. `DATABASE_URL`의 Lightsail 로컬 PostgreSQL에 복원
3. 임시 dump 삭제

원본과 대상 URL이 같거나 `MIGRATION_CONFIRM=YES`가 없으면 실행을 거부합니다.

### 8-3. 이전 후 재시작과 확인

```bash
pm2 restart vora-market --update-env
pm2 logs vora-market --lines 100
```

주요 테이블 건수를 확인합니다.

```bash
psql "$DATABASE_URL" -c "
SELECT 'users' AS table_name, count(*) FROM users
UNION ALL SELECT 'bets', count(*) FROM bets
UNION ALL SELECT 'transaction_requests', count(*) FROM transaction_requests
UNION ALL SELECT 'inquiries', count(*) FROM inquiries;
"
```

## 9. 이후 코드 업데이트

```bash
cd ~/voramarket
git pull
npm ci
set -a
source .env
set +a
npm run db:push
npm run build
pm2 restart vora-market --update-env
pm2 save
```

## 10. 운영 명령

```bash
pm2 status
pm2 logs vora-market
pm2 restart vora-market
sudo systemctl status postgresql
sudo systemctl restart postgresql
sudo systemctl status nginx
```

정기적으로 Lightsail 자동 스냅샷과 별도의 PostgreSQL dump 백업을 함께 운영하세요.