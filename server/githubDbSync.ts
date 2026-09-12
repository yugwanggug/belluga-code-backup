import { pool } from "./db";

const GITHUB_TOKEN = process.env.GITHUB_PERSONAL_ACCESS_TOKEN || "";
const GITHUB_OWNER = "salzajebal";
const GITHUB_REPO = "voramarket";
const BACKUP_DIR = "backups";

// 백업할 테이블 목록 (user_sessions 제외 전체)
const BACKUP_TABLES = [
  "users",
  "bets",
  "transaction_requests",
  "messages",
  "announcements",
  "settings",
  "inquiries",
  "inquiry_templates",
  "round_forced_directions",
  "round_results",
  "affiliate_settlements",
  "affiliate_commissions",
  "affiliates",
  "branches",
  "blocked_ips",
  "maintenance_symbols",
  "login_history",
  "forex_candles",
];

function getGithubApiHeaders() {
  return {
    Authorization: `token ${GITHUB_TOKEN}`,
    Accept: "application/vnd.github.v3+json",
    "Content-Type": "application/json",
    "User-Agent": "vora-markets-backup",
  };
}

/**
 * 프로덕션 DB의 주요 테이블을 JSON으로 내보내어 GitHub에 업로드
 * backups/YYYY-MM-DD_HHMM.json 형태로 저장
 */
export async function pushDbToGithub(): Promise<{ success: boolean; message: string }> {
  if (!GITHUB_TOKEN) {
    return { success: false, message: "GITHUB_PERSONAL_ACCESS_TOKEN 환경변수가 없습니다" };
  }

  if (!process.env.DATABASE_URL) {
    return { success: false, message: "DATABASE_URL 환경변수가 없습니다" };
  }

  try {
    console.log("[githubDbSync] DB 테이블 내보내기 시작...");
    const client = await pool.connect();

    const backup: Record<string, any[]> = {};
    let totalRows = 0;

    for (const table of BACKUP_TABLES) {
      try {
        const result = await client.query(`SELECT * FROM ${table} ORDER BY 1`);
        backup[table] = result.rows;
        totalRows += result.rows.length;
        console.log(`[githubDbSync]   ${table}: ${result.rows.length}행`);
      } catch {
        // 테이블이 없거나 오류 → 빈 배열로 건너뜀
        backup[table] = [];
      }
    }

    client.release();

    // KST 기준 파일명 생성
    const now = new Date();
    const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const dateStr = kst.toISOString().slice(0, 10);           // YYYY-MM-DD
    const timeStr = kst.toISOString().slice(11, 16).replace(":", ""); // HHMM
    const filePath = `${BACKUP_DIR}/${dateStr}_${timeStr}.json`;

    const backupPayload = {
      exportedAt: now.toISOString(),
      exportedAtKST: kst.toISOString().slice(0, 19).replace("T", " ") + " KST",
      totalRows,
      tables: backup,
    };

    const content = Buffer.from(JSON.stringify(backupPayload, null, 2)).toString("base64");

    // 기존 파일 SHA 확인 (같은 날짜·시간 덮어쓰기 시 필요)
    let sha: string | undefined;
    try {
      const checkRes = await fetch(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}`,
        { headers: getGithubApiHeaders() }
      );
      if (checkRes.ok) {
        const data = (await checkRes.json()) as any;
        sha = data.sha;
      }
    } catch { /* 신규 파일이면 SHA 없음 */ }

    const kstLabel = kst.toLocaleString("ko-KR", { timeZone: "UTC" }); // already KST
    const body: any = {
      message: `DB backup ${kstLabel} (KST) — ${totalRows}행`,
      content,
      branch: "main",
    };
    if (sha) body.sha = sha;

    const uploadRes = await fetch(
      `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}`,
      { method: "PUT", headers: getGithubApiHeaders(), body: JSON.stringify(body) }
    );

    if (!uploadRes.ok) {
      const err = (await uploadRes.json()) as any;
      return { success: false, message: `GitHub 업로드 실패: ${err.message}` };
    }

    const sizeMB = (JSON.stringify(backupPayload).length / 1024 / 1024).toFixed(2);
    console.log(`[githubDbSync] ✅ 백업 완료: ${filePath} (${sizeMB}MB, ${totalRows}행)`);
    return {
      success: true,
      message: `DB 백업 완료 (${sizeMB}MB, ${totalRows}행) → ${GITHUB_REPO}/${filePath}`,
    };
  } catch (err: any) {
    console.error("[githubDbSync] pushDbToGithub 오류:", err);
    return { success: false, message: err.message };
  }
}
