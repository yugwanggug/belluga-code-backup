const JOBS = ["github", "r2"];
const DEADLINE_MS = 30 * 60 * 1000;
const HALF_DAY = 12 * 60 * 60 * 1000;
const DAY = 2 * HALF_DAY;

export function latestSlot(now) {
  const start = Math.floor(now / DAY) * DAY;
  if (now >= start + 15 * 3600000) return start + 15 * 3600000;
  if (now >= start + 3 * 3600000) return start + 3 * 3600000;
  return start - DAY + 15 * 3600000;
}

export function resultFor(run, now) {
  const complete = JOBS.every(job => ["success", "failed"].includes(run.jobs?.[job]?.status));
  if (!complete && now < run.slot + DEADLINE_MS) return null;
  const statuses = Object.fromEntries(JOBS.map(job => [
    job, ["success", "failed"].includes(run.jobs?.[job]?.status)
      ? run.jobs[job].status : "missing",
  ]));
  const signature = JOBS.map(job => statuses[job]).join(":");
  return { statuses, signature, success: JOBS.every(job => statuses[job] === "success") };
}

function kst(timestamp) {
  return new Date(timestamp + 9 * 3600000).toISOString().replace("T", " ").slice(0, 16);
}

function notification(run, result, recovery = false) {
  const prefix = run.test ? "[시험] " : "";
  const title = recovery ? "백업 결과 갱신" : result.success ? "백업 성공" : "백업 실패·미확인";
  const lines = [`${prefix}[SPX GLOBAL ${title}]`, `${run.test ? "시험" : "예약"} 시각: ${kst(run.slot)} (한국시간)`];
  for (const job of JOBS) {
    const name = job === "github" ? "GitHub 코드 백업" : "Cloudflare R2 데이터 백업";
    const state = result.statuses[job];
    const label = state === "success" ? "성공" : state === "failed" ? "실패" : "실패 — 30분 내 완료 응답 없음";
    lines.push(`${name}: ${label}`);
  }
  if (Object.values(result.statuses).includes("missing")) {
    lines.push("서버 장애, 실행 누락 또는 보고 통신 장애 가능성이 있습니다. VPS 외부 감시에서 확인했습니다.");
  }
  return lines.join("\n");
}

export class BackupState {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.queue = Promise.resolve();
  }
  fetch(request) {
    const promise = this.queue.then(() => this.handle(request));
    this.queue = promise.catch(() => {});
    return promise;
  }
  async alarm() {
    // Independent of the VPS and account-level Cron Trigger quota.
    // Re-arm first so a later HTTP/API failure cannot stop external monitoring.
    await this.ctx.storage.setAlarm(Date.now() + 60000);
    await this.ctx.storage.put("last_alarm_tick", Date.now());
    await this.fetch(new Request("https://internal/check", { method: "POST" }));
  }
  async send(text) {
    try {
      if (!this.env.BACKUP_TELEGRAM_BOT_TOKEN || !this.env.BACKUP_TELEGRAM_CHAT_ID) return false;
      const response = await fetch(`https://api.telegram.org/bot${this.env.BACKUP_TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: this.env.BACKUP_TELEGRAM_CHAT_ID, text }),
        signal: AbortSignal.timeout(12000),
      });
      const body = await response.json();
      return response.ok && body.ok === true;
    } catch {
      return false;
    }
  }
  async evaluate(key, run, now) {
    const result = resultFor(run, now);
    if (!result || run.notified === result.signature) return { notified: false };
    const sent = await this.send(notification(run, result, Boolean(run.notified)));
    if (sent) {
      run.notified = result.signature;
      run.notification_time = now;
      await this.ctx.storage.put(key, run);
    }
    return { notified: sent, deliveryFailed: !sent, result: result.signature };
  }
  async handle(request) {
    const path = new URL(request.url).pathname;
    const now = Date.now();
    if (path === "/activate") {
      let config = await this.ctx.storage.get("config");
      if (!config) {
        config = { enabledSince: now, scanCursor: latestSlot(now) };
        await this.ctx.storage.put("config", config);
      }
      if (!await this.ctx.storage.getAlarm()) {
        await this.ctx.storage.setAlarm(now + 60000);
      }
      return Response.json({ activated: true, ...config });
    }
    if (path === "/report") {
      const data = await request.json();
      if (!JOBS.includes(data.job) || !["running", "success", "failed"].includes(data.status)
          || !Number.isSafeInteger(data.slot) || Math.abs(now - data.slot) > 2 * DAY
          || (data.test !== undefined && typeof data.test !== "boolean")) {
        return new Response("Invalid report", { status: 400 });
      }
      if (!data.test && latestSlot(data.slot) !== data.slot) {
        return new Response("Invalid scheduled slot", { status: 400 });
      }
      const id = data.test ? `test:${String(data.run_id).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80)}` : `slot:${data.slot}`;
      if (data.test && (!data.run_id || id === "test:")) return new Response("Missing test ID", { status: 400 });
      const run = await this.ctx.storage.get(id) || { slot: data.slot, test: Boolean(data.test), jobs: {} };
      const previous = run.jobs[data.job]?.status;
      // Retried start reports cannot turn a completed backup back into "running".
      if (data.status !== "running" || !["success", "failed"].includes(previous)) {
        run.jobs[data.job] = { status: data.status, received: now };
      }
      await this.ctx.storage.put(id, run);
      return Response.json({ accepted: true, ...(await this.evaluate(id, run, now)) });
    }
    if (path === "/simulate-missing") {
      const key = `test:missing-${now}`;
      const run = { slot: now - DEADLINE_MS - 1000, test: true, jobs: {} };
      await this.ctx.storage.put(key, run);
      return Response.json(await this.evaluate(key, run, now));
    }
    if (path === "/check") {
      const config = await this.ctx.storage.get("config");
      if (!config) return Response.json({ active: false });
      const slot = latestSlot(now);
      let cursor = config.scanCursor;
      const checked = [];
      // Persist missed slots, even when the VPS never reports either job.
      for (let count = 0; cursor < slot && count < 120; count++) {
        cursor += HALF_DAY;
        if (cursor >= config.enabledSince) {
          const key = `slot:${cursor}`;
          if (!await this.ctx.storage.get(key)) {
            await this.ctx.storage.put(key, { slot: cursor, test: false, jobs: {} });
          }
        }
      }
      config.scanCursor = cursor;
      await this.ctx.storage.put("config", config);
      const runs = await this.ctx.storage.list({ prefix: "slot:" });
      for (const [key, run] of runs) {
        if (!run.notified || resultFor(run, now)?.signature !== run.notified) {
          checked.push(await this.evaluate(key, run, now));
        }
      }
      // Retry Telegram delivery for test results too, but never affect scheduled slots.
      const tests = await this.ctx.storage.list({ prefix: "test:" });
      for (const [key, run] of tests) {
        if (!run.notified && now - run.slot < DAY) await this.evaluate(key, run, now);
      }
      return Response.json({ active: true, checked: checked.length,
        deliveryFailures: checked.filter(item => item.deliveryFailed).length });
    }
    if (path === "/status") {
      const config = await this.ctx.storage.get("config");
      const runs = await this.ctx.storage.list({ prefix: "slot:", reverse: true, limit: 4 });
      return Response.json({ active: Boolean(config), deadlineMinutes: 30,
        nextExternalCheck: await this.ctx.storage.getAlarm(),
        lastExternalCheck: await this.ctx.storage.get("last_alarm_tick") || null,
        recentRuns: [...runs.values()] });
    }
    return new Response("Not found", { status: 404 });
  }
}

export default {
  async fetch(request, env) {
    const supplied = request.headers.get("Authorization") || "";
    if (!env.REPORT_TOKEN || supplied !== `Bearer ${env.REPORT_TOKEN}`) {
      return new Response("Unauthorized", { status: 401 });
    }
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    if (Number(request.headers.get("Content-Length") || 0) > 4096) {
      return new Response("Too large", { status: 413 });
    }
    if (!["/report", "/activate", "/check", "/status", "/simulate-missing"].includes(new URL(request.url).pathname)) {
      return new Response("Not found", { status: 404 });
    }
    const id = env.STATE.idFromName("multibank");
    return env.STATE.get(id).fetch(request);
  },
  async scheduled(event, env, ctx) {
    const id = env.STATE.idFromName("multibank");
    ctx.waitUntil(env.STATE.get(id).fetch(new Request("https://internal/check", { method: "POST" })));
  },
};