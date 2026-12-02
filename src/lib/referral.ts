import "server-only";
import { prisma } from "@/lib/db";

type Db = Pick<typeof prisma, "customer" | "order" | "referralReward">;

// No 0/O/1/I so codes are easy to read out over the phone.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeCode(v: string) {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function makeCode(name: string) {
  const prefix = (normalizeCode(name).replace(/[0-9]/g, "") + "FFXX").slice(0, 4);
  let tail = "";
  for (let i = 0; i < 4; i++) tail += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return prefix + tail;
}

/** Returns the customer's referral code, creating one if they don't have it yet. */
export async function ensureReferralCode(customerId: string, db: Db = prisma): Promise<string> {
  const c = await db.customer.findUnique({ where: { id: customerId }, select: { name: true, referralCode: true } });
  if (!c) throw new Error("Customer not found");
  if (c.referralCode) return c.referralCode;
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = makeCode(c.name);
    if (await db.customer.findUnique({ where: { referralCode: code }, select: { id: true } })) continue;
    // Only set it if still empty (another request may have just set one).
    const res = await db.customer.updateMany({ where: { id: customerId, referralCode: null }, data: { referralCode: code } });
    if (res.count === 1) return code;
    const again = await db.customer.findUnique({ where: { id: customerId }, select: { referralCode: true } });
    if (again?.referralCode) return again.referralCode;
  }
  throw new Error("Could not generate a referral code");
}

/** A customer can use someone's referral code only on their first (non-cancelled) order, and only once. */
export async function isNewCustomer(customerId: string, db: Db = prisma) {
  const c = await db.customer.findUnique({ where: { id: customerId }, select: { referredById: true } });
  if (!c || c.referredById) return false;
  const orders = await db.order.count({ where: { customerId, status: { not: "CANCELLED" } } });
  return orders === 0;
}

export type CodeCheck = { ok: true; referrerId: string; referrerName: string } | { ok: false; error: string };

export async function validateReferralCode(rawCode: string, customerId: string, db: Db = prisma): Promise<CodeCheck> {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, error: "Enter a referral code." };
  const referrer = await db.customer.findUnique({ where: { referralCode: code }, select: { id: true, name: true } });
  if (!referrer) return { ok: false, error: `No customer has the referral code "${code}".` };
  if (referrer.id === customerId) return { ok: false, error: "A customer can't use their own referral code." };
  if (!(await isNewCustomer(customerId, db))) return { ok: false, error: "Referral codes are only for a new customer's first order." };
  return { ok: true, referrerId: referrer.id, referrerName: referrer.name };
}
