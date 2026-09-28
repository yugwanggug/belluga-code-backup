import assert from "node:assert/strict";
import { test } from "node:test";
import type { Affiliate } from "../shared/schema";
import { normalizeReferralCode, resolveSignupPath } from "./affiliateReferral";

test("가입코드는 공백을 정리하고 @@ 같은 맞춤값을 허용한다", () => {
  assert.equal(normalizeReferralCode("  @@  "), "@@");
  assert.equal(normalizeReferralCode(""), null);
  assert.equal(normalizeReferralCode(" ".repeat(4)), null);
  assert.equal(normalizeReferralCode("A".repeat(33)), null);
  assert.equal(normalizeReferralCode("bad\ncode"), null);
  assert.equal(normalizeReferralCode(42), null);
});

test("가입경로가 활성 총판의 코드와 일치할 때만 연결한다", async () => {
  const lookups: string[] = [];
  const storage = {
    async getAffiliateByReferralCode(code: string): Promise<Affiliate | undefined> {
      lookups.push(code);
      if (code === "@@") return { id: "affiliate-1", isActive: true } as Affiliate;
      if (code === "STOPPED") return { id: "affiliate-2", isActive: false } as Affiliate;
      return undefined;
    },
  };

  assert.deepEqual(await resolveSignupPath(storage, "  @@  "), {
    branchCode: "@@", affiliateId: "affiliate-1",
  });
  assert.deepEqual(await resolveSignupPath(storage, "STOPPED"), {
    branchCode: "STOPPED", affiliateId: null,
  });
  assert.deepEqual(await resolveSignupPath(storage, "지인 소개"), {
    branchCode: "지인 소개", affiliateId: null,
  });
  assert.deepEqual(await resolveSignupPath(storage, "  "), {
    branchCode: null, affiliateId: null,
  });
  assert.deepEqual(lookups, ["@@", "STOPPED", "지인 소개"]);
});