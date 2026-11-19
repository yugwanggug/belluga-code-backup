# 실제 운영 VPS 암호화 복구 백업

## 보관 범위

사용자가 지정한 운영 VPS에서 검증한 앱 폴더와 실행 의존성, PostgreSQL의
일관성 있는 DB 덤프·역할 설정, 실행 환경, Nginx·인증서·서비스 설정을
전용 비공개 R2 저장소에 Restic으로 암호화하여 보관합니다.

서버 내부 폴더·DB·서비스에는 과거 이름이 남아 있으므로 이름만으로 다른 서버나
다른 R2 저장소를 선택하지 않습니다. 이 백업의 대상은 운영 도메인
multibankgroupkorea.com과 실제 실행 파일을 대조해 확인한 서버입니다.

## VPS가 사라진 경우

1. Cloudflare 계정과 비밀번호 관리자에 접근합니다.
2. R2의 `multibank-korea-vps-backups` 저장소에 Object Read & Write 권한이 있는
   Access Key ID와 Secret Access Key를 준비합니다. 키가 유실되었으면 Cloudflare에서
   새 키를 생성할 수 있습니다.
3. **기존 RESTIC_PASSWORD를 반드시 준비합니다.** 새 암호를 만들어서는 기존
   백업을 복구할 수 없습니다. 이 암호는 VPS·R2와 분리된 비밀번호 관리자에도 보관합니다.
4. 새 Ubuntu 24.04 환경과 PostgreSQL 16, Restic 및 기록된 Node.js 버전을 준비합니다.
5. 환경 변수로 R2 키와 RESTIC_PASSWORD를 안전하게 입력합니다. 실제 값을 명령행 인자,
   Git 저장소, 채팅 또는 로그에 남기지 않습니다.
6. RESTIC_REPOSITORY는 다음 형식입니다.
   `s3:https://<Cloudflare 계정 ID>.r2.cloudflarestorage.com/multibank-korea-vps-backups/restic`
7. `restic snapshots`, `restic check --read-data`로 백업을 확인합니다.
8. `restic restore <스냅샷 ID> --target <빈 복구 디렉터리>`로 복원합니다.
9. 복원된 metadata 폴더에서 database.dump, postgres-roles.sql, runtime-environment.json,
   target-and-build.json, runtime-versions.json 및 table-counts.json을 확인합니다.
   환경·역할 파일에는 인증값이 있으므로 화면·로그에 출력하지 않습니다.
10. 새로 만든 별도 PostgreSQL DB에 역할과 DB 덤프를 복원합니다. table-counts.json과
    모든 공개 스키마 테이블의 행 수를 대조합니다.
11. 복원된 앱·의존성·환경과 웹서버·서비스 설정을 새 서버에 맞게 설치하고 검증합니다.
    DNS를 바꾸기 전에 로그인·관리자·거래·데이터 보존 여부를 확인합니다.
12. 기존 운영 DB나 서버가 살아 있다면 절대 그 위에 덮어쓰거나 초기화하지 않습니다.

## 검증 및 제한

백업 완료 판단에는 R2의 암호화 데이터 전체 검사, 복원 파일 해시 대조,
운영 DB와 분리된 임시 PostgreSQL에서의 실제 복원 및 테이블별 행 수 검증이 필요합니다.
파일 목록이 보이는 것만으로 복구 가능하다고 판단하지 않습니다.

정식 백업은 한국시간 매일 00시·12시에 GitHub 코드 백업과 R2 전체 복구 백업을
동시에 실행합니다. 기존 백업은 삭제하거나 정리하지 않습니다.
활성 서버는 85.11.190.61이며, 이전 .60 서버는 중지 상태를 유지합니다.
새 서버에는 vora 시스템 계정과 복원된 앱 디렉터리 소유권이 필요합니다.
Node 실행 파일 및 심볼릭 링크와 /opt/spx-runtime도 R2 복구 대상에 포함됩니다.
복구 후에는 운영 앱을 먼저 검증하고, 새 서버의 신원을 확인하여 백업 대상 설정을
갱신한 뒤 백업 타이머를 활성화합니다. 원본과 복제본의 백업을 동시에 실행하지 않습니다.
VPS에서 발견하지 못한 별도 외부 저장소가 있다면 그 데이터는 별도로 백업해야 합니다.