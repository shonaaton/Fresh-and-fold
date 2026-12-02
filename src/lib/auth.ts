import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "./db";
import { SESSION_COOKIE, verifySession, type SessionUser } from "./session";

/** Current logged-in user, re-checked against the database (so deactivated users lose access immediately). */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user || !user.active) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role === "ADMIN" ? "ADMIN" : "STAFF" };
});

export async function requireUser() {
  const user = await getUser();
  // "expired" tells the middleware to drop a cookie that is validly signed but whose
  // user no longer exists or was disabled (otherwise /login and / would redirect forever).
  if (!user) redirect("/login?expired=1");
  return user;
}

/** For admin-only pages and actions (finance, staff, settings). */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/?denied=1");
  return user;
}
