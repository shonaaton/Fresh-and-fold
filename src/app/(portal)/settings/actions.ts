"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { num, str } from "@/lib/form";

export type Msg = { ok?: string; error?: string };

export async function saveBusiness(_: Msg, fd: FormData): Promise<Msg> {
  await requireAdmin();
  const businessName = str(fd, "businessName");
  if (!businessName) return { error: "Business name is required." };
  await prisma.setting.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {
      businessName,
      currency: str(fd, "currency") || "₹",
      phone: str(fd, "phone"),
      email: str(fd, "email"),
      address: str(fd, "address"),
      taxRate: Math.min(100, Math.max(0, num(fd, "taxRate"))),
      receiptNote: str(fd, "receiptNote"),
    },
  });
  revalidatePath("/", "layout");
  return { ok: "Business details saved." };
}

export async function createUser(_: Msg, fd: FormData): Promise<Msg> {
  await requireAdmin();
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const role = str(fd, "role") === "ADMIN" ? "ADMIN" : "STAFF";
  if (!name || !email) return { error: "Name and email are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (await prisma.user.findUnique({ where: { email } })) return { error: "A login with this email already exists." };
  await prisma.user.create({ data: { name, email, role, passwordHash: await bcrypt.hash(password, 10) } });
  revalidatePath("/settings");
  return { ok: `Login created for ${email}.` };
}

export async function toggleUser(id: string) {
  const me = await requireAdmin();
  if (id === me.id) return; // can't lock yourself out
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u) return;
  await prisma.user.update({ where: { id }, data: { active: !u.active } });
  revalidatePath("/settings");
}

export async function resetPassword(id: string, _: Msg, fd: FormData): Promise<Msg> {
  await requireAdmin();
  const password = str(fd, "password");
  if (password.length < 8) return { error: "At least 8 characters." };
  await prisma.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  return { ok: "Password updated." };
}

export async function changeMyPassword(_: Msg, fd: FormData): Promise<Msg> {
  const me = await requireAdmin();
  const user = await prisma.user.findUnique({ where: { id: me.id } });
  if (!user || !(await bcrypt.compare(str(fd, "current"), user.passwordHash))) return { error: "Current password is incorrect." };
  const next = str(fd, "next");
  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  if (next !== str(fd, "confirm")) return { error: "New passwords don't match." };
  await prisma.user.update({ where: { id: me.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  return { ok: "Your password has been changed." };
}
