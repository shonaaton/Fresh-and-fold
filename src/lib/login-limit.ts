import "server-only";
import { prisma } from "@/lib/db";

// Failed-login throttle shared by every server instance (kept in the LoginAttempt table),
// so on Vercel a guesser can't dodge it by landing on a different function instance.
// If the table doesn't exist yet (schema not pushed), it falls back to a per-instance counter.

export const MAX_FAILURES = 5;
const WINDOW_MINUTES = 10; // keep in step with INTERVAL '10 minutes' in recordFailure()

const memory = new Map<string, { count: number; until: number }>();
let warned = false;
function fallback(e: unknown) {
  if (!warned) { warned = true; console.warn("Login limiter: LoginAttempt table unavailable, using in-memory counts.", e); }
}

/** True when this key has failed too often recently. */
export async function isLocked(key: string): Promise<boolean> {
  try {
    const row = await prisma.loginAttempt.findUnique({ where: { key } });
    return !!row && row.count >= MAX_FAILURES && row.until > new Date();
  } catch (e) {
    fallback(e);
    const a = memory.get(key);
    return !!a && a.count >= MAX_FAILURES && a.until > Date.now();
  }
}

/** Counts a failed attempt. Starts a fresh window once the previous one has run out. */
export async function recordFailure(key: string): Promise<void> {
  try {
    // Prisma stores DateTime as UTC without a time zone, so compare against NOW() in UTC.
    // One atomic statement, so failures arriving at the same moment on different instances all count.
    await prisma.$executeRaw`
      INSERT INTO "LoginAttempt" ("key", "count", "until")
      VALUES (${key}, 1, (NOW() AT TIME ZONE 'UTC') + INTERVAL '10 minutes')
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "LoginAttempt"."until" > (NOW() AT TIME ZONE 'UTC') THEN "LoginAttempt"."count" + 1 ELSE 1 END,
        "until" = (NOW() AT TIME ZONE 'UTC') + INTERVAL '10 minutes'`;
    // Housekeeping: drop long-expired rows now and then.
    if (Math.random() < 0.05) await prisma.loginAttempt.deleteMany({ where: { until: { lt: new Date(Date.now() - 86_400_000) } } });
  } catch (e) {
    fallback(e);
    const a = memory.get(key);
    const count = (a && a.until > Date.now() ? a.count : 0) + 1;
    memory.set(key, { count, until: Date.now() + WINDOW_MINUTES * 60_000 });
  }
}

export async function clearFailures(key: string): Promise<void> {
  memory.delete(key);
  try {
    await prisma.loginAttempt.deleteMany({ where: { key } });
  } catch (e) {
    fallback(e);
  }
}
