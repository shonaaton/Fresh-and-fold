"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { date, paise, str } from "@/lib/form";
import { PAYMENT_METHODS } from "@/lib/constants";

export async function createExpense(fd: FormData) {
  await requireAdmin();
  const amount = paise(fd, "amount");
  const description = str(fd, "description");
  if (amount <= 0 || !description) return;
  const m = str(fd, "method");
  await prisma.expense.create({
    data: {
      date: date(fd, "date") ?? new Date(),
      category: str(fd, "category") || "Other",
      description,
      amount,
      method: (PAYMENT_METHODS as readonly string[]).includes(m) ? m : "CASH",
    },
  });
  revalidatePath("/expenses");
}

export async function deleteExpense(id: string) {
  await requireAdmin();
  await prisma.expense.delete({ where: { id } });
  revalidatePath("/expenses");
}
