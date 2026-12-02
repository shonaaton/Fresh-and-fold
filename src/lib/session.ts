// Edge-safe session helpers (used by middleware and server code). No database access here.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "ff_session";
export const SESSION_MAX_AGE = 60 * 60 * 12; // 12 hours

export type SessionUser = { id: string; name: string; email: string; role: "ADMIN" | "STAFF" };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to a random string of 32+ characters");
  return new TextEncoder().encode(s);
}

export async function signSession(user: SessionUser) {
  return new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return { id: String(payload.id), name: String(payload.name), email: String(payload.email), role: payload.role === "ADMIN" ? "ADMIN" : "STAFF" };
  } catch {
    return null;
  }
}
