"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { date, num, optStr, str } from "@/lib/form";
import { round2 } from "@/lib/format";
import { ORDER_STATUSES, PAYMENT_METHODS } from "@/lib/constants";

export type OrderState = { error?: string };

const ItemSchema = z.object({
  serviceId: z.string().nullable().optional(),
  description: z.string().trim().min(1).max(200),
  quantity: z.number().positive().max(100000),
  unitPrice: z.number().min(0).max(10000000),
});

function method(v: string) {
  return (PAYMENT_METHODS as readonly string[]).includes(v) ? v : "CASH";
}

export async function createOrder(_: OrderState, fd: FormData): Promise<OrderState> {
  const user = await requireUser();
  const settings = await getSettings();

  const customerId = str(fd, "customerId");
  if (!customerId || !(await prisma.customer.findUnique({ where: { id: customerId } }))) return { error: "Choose a customer." };

  let items: z.infer<typeof ItemSchema>[];
  try {
    items = z.array(ItemSchema).min(1).parse(JSON.parse(str(fd, "items") || "[]"));
  } catch {
    return { error: "Add at least one item with a description, quantity and price." };
  }

  const lines = items.map((i) => ({
    serviceId: i.serviceId || null,
    description: i.description,
    quantity: i.quantity,
    unitPrice: round2(i.unitPrice),
    amount: round2(i.quantity * i.unitPrice),
  }));
  const subtotal = round2(lines.reduce((a, l) => a + l.amount, 0));
  const discount = Math.min(Math.max(0, round2(num(fd, "discount"))), subtotal);
  const tax = round2(((subtotal - discount) * settings.taxRate) / 100);
  const total = round2(subtotal - discount + tax);
  const paidNow = Math.min(Math.max(0, round2(num(fd, "paidNow"))), total);

  const order = await prisma.$transaction(async (tx) => {
    const last = await tx.order.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
    return tx.order.create({
      data: {
        number: (last?.number ?? 0) + 1,
        customerId,
        express: fd.get("express") === "on",
        dueAt: date(fd, "dueAt"),
        notes: optStr(fd, "notes"),
        subtotal,
        discount,
        tax,
        total,
        createdById: user.id,
        items: { create: lines },
        payments: paidNow > 0 ? { create: [{ amount: paidNow, method: method(str(fd, "method")) }] } : undefined,
      },
    });
  });

  revalidatePath("/orders");
  redirect(`/orders/${order.id}?created=1`);
}

export async function updateStatus(id: string, fd: FormData) {
  await requireUser();
  const status = str(fd, "status");
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return;
  if (status === "CANCELLED") await requireAdmin();
  await prisma.order.update({
    where: { id },
    data: { status, deliveredAt: status === "DELIVERED" ? new Date() : null },
  });
  revalidatePath(`/orders/${id}`);
  revalidatePath("/orders");
}

export async function addPayment(id: string, fd: FormData) {
  await requireUser();
  const order = await prisma.order.findUnique({ where: { id }, include: { payments: true } });
  if (!order || order.status === "CANCELLED") return;
  const due = round2(order.total - order.payments.reduce((a, p) => a + p.amount, 0));
  const amount = Math.min(round2(num(fd, "amount")), due);
  if (amount <= 0) return;
  await prisma.payment.create({ data: { orderId: id, amount, method: method(str(fd, "method")), reference: optStr(fd, "reference") } });
  revalidatePath(`/orders/${id}`);
}

export async function deletePayment(orderId: string, paymentId: string) {
  await requireAdmin();
  await prisma.payment.deleteMany({ where: { id: paymentId, orderId } });
  revalidatePath(`/orders/${orderId}`);
}

export async function updateOrderMeta(id: string, fd: FormData) {
  await requireUser();
  await prisma.order.update({ where: { id }, data: { dueAt: date(fd, "dueAt"), notes: optStr(fd, "notes"), express: fd.get("express") === "on" } });
  revalidatePath(`/orders/${id}`);
}
