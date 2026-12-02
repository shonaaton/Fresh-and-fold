"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { date, num, optStr, str } from "@/lib/form";
import { round2 } from "@/lib/format";

export async function createStaff(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const position = str(fd, "position");
  const salary = round2(num(fd, "salary"));
  if (!name || !position || salary < 0) return;
  await prisma.staff.create({ data: { name, position, salary, phone: optStr(fd, "phone"), joinedAt: date(fd, "joinedAt") ?? new Date() } });
  revalidatePath("/staff");
}

export async function updateStaff(id: string, fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const position = str(fd, "position");
  if (!name || !position) return;
  await prisma.staff.update({
    where: { id },
    data: { name, position, salary: Math.max(0, round2(num(fd, "salary"))), phone: optStr(fd, "phone"), active: fd.get("active") === "on" },
  });
  revalidatePath("/staff");
}

/** Creates a PENDING payroll row for every active staff member who doesn't have one for the period. */
export async function generatePayroll(period: string) {
  await requireAdmin();
  if (!/^\d{4}-\d{2}$/.test(period)) return;
  const staff = await prisma.staff.findMany({ where: { active: true, payrolls: { none: { period } } } });
  for (const s of staff) {
    await prisma.payrollRecord.create({ data: { staffId: s.id, period, baseSalary: s.salary, netPay: s.salary } });
  }
  revalidatePath("/staff");
}

export async function updatePayroll(id: string, fd: FormData) {
  await requireAdmin();
  const rec = await prisma.payrollRecord.findUnique({ where: { id } });
  if (!rec || rec.status === "PAID") return;
  const baseSalary = Math.max(0, round2(num(fd, "baseSalary")));
  const bonus = Math.max(0, round2(num(fd, "bonus")));
  const deductions = Math.max(0, round2(num(fd, "deductions")));
  const netPay = Math.max(0, round2(baseSalary + bonus - deductions));
  const markPaid = fd.get("intent") === "pay";
  await prisma.payrollRecord.update({
    where: { id },
    data: { baseSalary, bonus, deductions, netPay, ...(markPaid ? { status: "PAID", paidAt: new Date() } : {}) },
  });
  revalidatePath("/staff");
}

export async function undoPayroll(id: string) {
  await requireAdmin();
  await prisma.payrollRecord.update({ where: { id }, data: { status: "PENDING", paidAt: null } });
  revalidatePath("/staff");
}

export async function deletePayroll(id: string) {
  await requireAdmin();
  await prisma.payrollRecord.deleteMany({ where: { id, status: "PENDING" } });
  revalidatePath("/staff");
}
