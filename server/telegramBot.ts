import type { IStorage } from "./storage";

const SETTINGS_BOT_TOKEN = "telegram_bot_token";
const SETTINGS_CHAT_ID = "telegram_notification_chat_id";

async function getBotSettings(storage: IStorage): Promise<{ token: string; chatId: string } | null> {
  const token = await storage.getSetting(SETTINGS_BOT_TOKEN);
  const chatId = await storage.getSetting(SETTINGS_CHAT_ID);
  if (!token || !chatId) return null;
  return { token, chatId };
}

export async function sendTelegramNotification(storage: IStorage, message: string): Promise<void> {
  try {
    const settings = await getBotSettings(storage);
    if (!settings) return;

    const url = `https://api.telegram.org/bot${settings.token}/sendMessage`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: settings.chatId,
        text: message,
        parse_mode: "HTML",
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.warn(`[Telegram] 알림 전송 실패 (${res.status}): ${body}`);
    }
  } catch (err) {
    console.warn("[Telegram] 알림 전송 중 오류:", err);
  }
}

function getKSTTimeString(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().replace("T", " ").substring(0, 16);
}

function truncate(str: string, max: number): string {
  if (!str) return "";
  return str.length > max ? str.substring(0, max) + "..." : str;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export async function notifyNewInquiry(
  storage: IStorage,
  opts: { username: string; name?: string | null; title: string; content: string }
): Promise<void> {
  const displayName = escapeHtml(opts.name || opts.username);
  const msg =
    `📩 <b>[고객센터 문의 접수]</b>\n` +
    `👤 사용자: ${displayName}\n` +
    `📌 제목: ${escapeHtml(truncate(opts.title, 50))}\n` +
    `💬 내용: ${escapeHtml(truncate(opts.content, 100))}\n` +
    `🕐 시각: ${getKSTTimeString()}`;
  return sendTelegramNotification(storage, msg);
}

export async function notifyAccountIssuanceRequest(
  storage: IStorage,
  opts: { username: string; name?: string | null }
): Promise<void> {
  const msg =
    `🏦 <b>[입금계좌 발급 신청]</b>\n` +
    `👤 사용자: ${escapeHtml(opts.name || opts.username)}\n` +
    `🪪 아이디: ${escapeHtml(opts.username)}\n` +
    `🕐 시각: ${getKSTTimeString()}`;
  return sendTelegramNotification(storage, msg);
}

export async function notifyDepositRequest(
  storage: IStorage,
  opts: { username: string; name?: string | null; amount: string; bankName?: string | null; accountHolder?: string | null; accountNumber?: string | null }
): Promise<void> {
  const displayName = escapeHtml(opts.name || opts.username);
  const amountNum = parseFloat(opts.amount);
  const formattedAmount = isNaN(amountNum) ? opts.amount : amountNum.toLocaleString("ko-KR") + "원";
  const bankInfo = [opts.bankName, opts.accountHolder].filter(Boolean).join(" | ");
  const acct = opts.accountNumber ? `\n🏦 계좌: ${escapeHtml(opts.accountNumber)}` : "";

  const msg =
    `💰 <b>[입금신청]</b>\n` +
    `👤 사용자: ${displayName}\n` +
    `💵 금액: ${formattedAmount}\n` +
    (bankInfo ? `🏛 은행: ${escapeHtml(bankInfo)}` : "") +
    acct +
    `\n🕐 시각: ${getKSTTimeString()}`;
  return sendTelegramNotification(storage, msg);
}

export async function notifyLargeBet(
  storage: IStorage,
  opts: { username: string; name?: string | null; symbol: string; duration: number; direction: string; amount: number }
): Promise<void> {
  const displayName = escapeHtml(opts.name || opts.username);
  const formattedAmount = opts.amount.toLocaleString("ko-KR") + "원";
  const dirLabel = opts.direction === "long" ? "매수 ↑" : "매도 ↓";
  const durationLabel = "5분";

  const msg =
    `🎯 <b>[고액베팅 알림]</b>\n` +
    `👤 사용자: ${displayName}\n` +
    `📊 종목: ${escapeHtml(opts.symbol)} (${durationLabel})\n` +
    `📈 방향: ${dirLabel}\n` +
    `💵 금액: ${formattedAmount}\n` +
    `🕐 시각: ${getKSTTimeString()}`;
  return sendTelegramNotification(storage, msg);
}

export async function notifyNewUserRegister(
  storage: IStorage,
  opts: { username: string; name?: string | null; phone?: string | null; branchCode?: string | null; bankName?: string | null; accountNumber?: string | null }
): Promise<void> {
  const displayName = escapeHtml(opts.name || opts.username);
  const msg =
    `🆕 <b>[신규 회원가입]</b>\n` +
    `👤 아이디: ${escapeHtml(opts.username)}\n` +
    `📛 이름: ${displayName}\n` +
    (opts.phone ? `📱 연락처: ${escapeHtml(opts.phone)}\n` : ``) +
    (opts.branchCode ? `🏢 추천코드: ${escapeHtml(opts.branchCode)}\n` : ``) +
    (opts.bankName ? `🏦 은행: ${escapeHtml(opts.bankName)}\n` : ``) +
    (opts.accountNumber ? `💳 계좌번호: ${escapeHtml(opts.accountNumber)}\n` : ``) +
    `🕐 시각: ${getKSTTimeString()}`;
  return sendTelegramNotification(storage, msg);
}

export async function notifyWithdrawalRequest(
  storage: IStorage,
  opts: { username: string; name?: string | null; amount: string; bankName?: string | null; accountHolder?: string | null; accountNumber?: string | null }
): Promise<void> {
  const displayName = escapeHtml(opts.name || opts.username);
  const amountNum = parseFloat(opts.amount);
  const formattedAmount = isNaN(amountNum) ? opts.amount : amountNum.toLocaleString("ko-KR") + "원";
  const bankInfo = [opts.bankName, opts.accountHolder].filter(Boolean).join(" | ");
  const acct = opts.accountNumber ? `\n🏦 계좌: ${escapeHtml(opts.accountNumber)}` : "";

  const msg =
    `💸 <b>[출금신청]</b>\n` +
    `👤 사용자: ${displayName}\n` +
    `💵 금액: ${formattedAmount}\n` +
    (bankInfo ? `🏛 은행: ${escapeHtml(bankInfo)}` : "") +
    acct +
    `\n🕐 시각: ${getKSTTimeString()}`;
  return sendTelegramNotification(storage, msg);
}
