import type { IStorage } from "./storage";

export function normalizeReferralCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim();
  if (!code || code.length > 32 || /[\u0000-\u001f\u007f]/.test(code)) return null;
  return code;
}

export async function resolveSignupPath(
  storage: Pick<IStorage, "getAffiliateByReferralCode">,
  value: unknown,
): Promise<{ branchCode: string | null; affiliateId: string | null }> {
  const branchCode = typeof value === "string" ? value.trim() || null : null;
  if (!branchCode) return { branchCode: null, affiliateId: null };

  const affiliate = await storage.getAffiliateByReferralCode(branchCode);
  return { branchCode, affiliateId: affiliate?.isActive ? affiliate.id : null };
}