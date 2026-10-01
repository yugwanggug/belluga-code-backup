import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { IStorage } from "./storage";
import {
  notifyAccountIssuanceRequest,
  notifyDepositRequest,
  notifyNewInquiry,
  notifyNewUserRegister,
  notifyWithdrawalRequest,
} from "./telegramBot";

const originalFetch = globalThis.fetch;
after(() => { globalThis.fetch = originalFetch; });

test("신청 유형별 알림을 설정된 채팅으로 보내고 HTML 입력을 이스케이프한다", async () => {
  const messages: string[] = [];
  const storage = {
    getSetting: async (key: string) => key === "telegram_bot_token" ? "test-token" : "test-chat",
  } as IStorage;
  globalThis.fetch = async (_url, init) => {
    const payload = JSON.parse(String(init?.body));
    assert.equal(payload.chat_id, "test-chat");
    assert.equal(payload.parse_mode, "HTML");
    messages.push(payload.text);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  await notifyNewUserRegister(storage, { username: "new-user", name: "김<테스트>" });
  await notifyDepositRequest(storage, { username: "member", amount: "20000" });
  await notifyWithdrawalRequest(storage, { username: "member", amount: "10000" });
  await notifyAccountIssuanceRequest(storage, { username: "member" });
  await notifyNewInquiry(storage, { username: "member", title: "<문의>", content: "a & b" });

  assert.equal(messages.length, 5);
  assert.match(messages[0], /신규 회원가입/);
  assert.match(messages[0], /김&lt;테스트&gt;/);
  assert.doesNotMatch(messages[0], /은행:|계좌번호:|undefined|null/);
  assert.match(messages[1], /입금신청/);
  assert.match(messages[2], /출금신청/);
  assert.match(messages[3], /입금계좌 발급 신청/);
  assert.match(messages[4], /고객센터 문의 접수/);
  assert.match(messages[4], /&lt;문의&gt;/);
  assert.match(messages[4], /a &amp; b/);
});

test("가입 알림은 기존 항목과 은행·계좌번호를 표시하고 계좌의 앞자리 0을 유지한다", async () => {
  const messages: string[] = [];
  const storage = {
    getSetting: async (key: string) => key === "telegram_bot_token" ? "test-token" : "test-chat",
  } as IStorage;
  globalThis.fetch = async (_url, init) => {
    const payload = JSON.parse(String(init?.body));
    assert.equal(payload.chat_id, "test-chat");
    assert.equal(payload.parse_mode, "HTML");
    messages.push(payload.text);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  await notifyNewUserRegister(storage, {
    username: "signup-test",
    name: "테스트회원",
    phone: "test-phone",
    branchCode: "01",
    bankName: "테스트은행",
    accountNumber: "000-0012-3456",
  });
  assert.match(messages[0], /아이디: signup-test/);
  assert.match(messages[0], /이름: 테스트회원/);
  assert.match(messages[0], /연락처: test-phone/);
  assert.match(messages[0], /추천코드: 01/);
  assert.match(messages[0], /은행: 테스트은행\n/);
  assert.match(messages[0], /계좌번호: 000-0012-3456\n/);
  assert.match(messages[0], /시각: \d{4}-\d{2}-\d{2} \d{2}:\d{2}/);

  await notifyNewUserRegister(storage, {
    username: "escape-test",
    bankName: "<테스트> & 은행",
    accountNumber: '00<&>"',
  });
  assert.match(messages[1], /은행: &lt;테스트&gt; &amp; 은행/);
  assert.match(messages[1], /계좌번호: 00&lt;&amp;&gt;&quot;/);

  await notifyNewUserRegister(storage, {
    username: "legacy-test",
    bankName: null,
    accountNumber: null,
  });
  assert.doesNotMatch(messages[2], /은행:|계좌번호:|undefined|null/);
});