"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { date, num, optStr, str } from "@/lib/form";
import { round2 } from "@/lib/format";
import { INTAKE_MODES, PAYMENT_METHODS, REFERRAL_NEW_PERCENT, REFERRAL_REWARD_PERCENT, RETURN_MODES, orderFlow } from "@/lib/constants";
import { normalizeCode, validateReferralCode, type CodeCheck } from "@/lib/referral";

export type OrderState = { error?: string };

/** Used by the order form to check a referral code before the order is created. */
export async function checkReferralCode(code: string, customerId: string): Promise<{ ok: boolean; message: string }> {
  await requireUser();
  if (!customerId) return { ok: false, message: "Choose the customer first." };
  const r = await validateReferralCode(code, customerId);
  return r.ok ? { ok: true, message: `Referred by ${r.referrerName}` } : { ok: false, message: r.error };
}

class OrderError extends Error {}

const ItemSchema = z.object({
  serviceId: z.string().nullable().optional(),
  description: z.string().trim().min(1).max(200),
  quantity: z.number().positive().max(100000),
  unitPrice: z.number().min(0).max(10000000),
});

function method(v: string) {
  return (PAYMENT_METHODS as readonly string[]).includes(v) ? v : "CASH";
}

function readModes(fd: FormData) {
  const intake = (INTAKE_MODES as readonly string[]).includes(str(fd, "intake")) ? str(fd, "intake") : "WALK_IN";
  const returnMode = (RETURN_MODES as readonly string[]).includes(str(fd, "returnMode")) ? str(fd, "returnMode") : "COLLECT";
  const home = intake === "PICKUP" || returnMode === "DELIVERY";
  return { intake, returnMode, address: home ? optStr(fd, "address") : null, pickupAt: intake === "PICKUP" ? dateTime(fd, "pickupAt") : null };
}

function dateTime(fd: FormData, key: string) {
  const v = str(fd, key);
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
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
  const manualDiscount = Math.max(0, round2(num(fd, "discount")));
  const referralCode = normalizeCode(str(fd, "referralCode"));
  const useReward = fd.get("useReward") === "on";
  const payMethod = method(str(fd, "method"));
  const paidRequested = Math.max(0, round2(num(fd, "paidNow")));
  const modes = readModes(fd);
  if ((modes.intake === "PICKUP" || modes.returnMode === "DELIVERY") && !modes.address) return { error: "Enter the address for home pickup / delivery." };

  let order;
  try {
    order = await prisma.$transaction(async (tx) => {
      // New customer using someone's referral code -> REFERRAL_NEW_PERCENT off.
      let codeCheck: CodeCheck | null = null;
      if (referralCode) {
        codeCheck = await validateReferralCode(referralCode, customerId, tx);
        if (!codeCheck.ok) throw new OrderError(codeCheck.error);
      }
      // Existing customer spending a reward they earned by referring someone -> REFERRAL_REWARD_PERCENT off.
      const reward = useReward
        ? await tx.referralReward.findFirst({ where: { customerId, status: "AVAILABLE" }, orderBy: { createdAt: "asc" } })
        : null;
      if (useReward && !reward) throw new OrderError("This customer has no referral reward available any more.");

      const referralPercent = (codeCheck ? REFERRAL_NEW_PERCENT : 0) + (reward ? reward.percent : 0);
      const referralDiscount = round2((subtotal * referralPercent) / 100);
      const discount = Math.min(round2(referralDiscount + manualDiscount), subtotal);
      const tax = round2(((subtotal - discount) * settings.taxRate) / 100);
      const total = round2(subtotal - discount + tax);
      const paidNow = Math.min(paidRequested, total);

      const last = await tx.order.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
      const created = await tx.order.create({
        data: {
          number: (last?.number ?? 0) + 1,
          customerId,
          ...modes,
          status: modes.intake === "PICKUP" ? "PICKUP_SCHEDULED" : "RECEIVED",
          express: fd.get("express") === "on",
          dueAt: date(fd, "dueAt"),
          notes: optStr(fd, "notes"),
          subtotal,
          discount,
          referralDiscount: Math.min(referralDiscount, discount),
          referralCode: codeCheck ? referralCode : null,
          tax,
          total,
          createdById: user.id,
          items: { create: lines },
          payments: paidNow > 0 ? { create: [{ amount: paidNow, method: payMethod }] } : undefined,
        },
      });

      if (codeCheck?.ok) {
        await tx.customer.update({ where: { id: customerId }, data: { referredById: codeCheck.referrerId } });
        await tx.referralReward.create({
          data: { customerId: codeCheck.referrerId, percent: REFERRAL_REWARD_PERCENT, sourceOrderId: created.id },
        });
      }
      if (reward) {
        const used = await tx.referralReward.updateMany({
          where: { id: reward.id, status: "AVAILABLE" },
          data: { status: "USED", usedOrderId: created.id, usedAt: new Date() },
        });
        if (used.count !== 1) throw new OrderError("This referral reward was just used on another order.");
      }
      return created;
    }, { timeout: 15000 });
  } catch (e) {
    if (e instanceof OrderError) return { error: e.message };
    throw e;
  }

  revalidatePath("/orders");
  redirect(`/orders/${order.id}?created=1`);
}

export async function updateStatus(id: string, fd: FormData) {
  await requireUser();
  const status = str(fd, "status");
  if (status === "CANCELLED") await requireAdmin();
  await prisma.$transaction(async (tx) => {
    const before = await tx.order.findUnique({ where: { id }, select: { status: true, intake: true, returnMode: true, customerId: true, rewardUsed: true, rewardEarned: true } });
    if (!before) return;
    if (status !== "CANCELLED" && !orderFlow(before).includes(status)) return;
    await tx.order.update({
      where: { id },
      data: { status, deliveredAt: status === "DELIVERED" ? new Date() : null },
    });
    if (status !== "CANCELLED" || before.status === "CANCELLED") return;
    // Cancelling gives back a reward spent on this order...
    if (before.rewardUsed) {
      await tx.referralReward.update({ where: { id: before.rewardUsed.id }, data: { status: "AVAILABLE", usedOrderId: null, usedAt: null } });
    }
    // ...and takes back the referrer's reward if it hasn't been spent yet, so the code can be used again.
    if (before.rewardEarned?.status === "AVAILABLE") {
      await tx.referralReward.delete({ where: { id: before.rewardEarned.id } });
      await tx.customer.update({ where: { id: before.customerId }, data: { referredById: null } });
    }
  });
  revalidatePath(`/orders/${id}`);
  revalidatePath("/customers");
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
  const order = await prisma.order.findUnique({ where: { id }, select: { status: true } });
  if (!order) return;
  const modes = readModes(fd);
  // If the order type changed, move it to a stage that exists for the new type.
  let status = order.status;
  if (status === "PICKUP_SCHEDULED" && modes.intake !== "PICKUP") status = "RECEIVED";
  if (status === "OUT_FOR_DELIVERY" && modes.returnMode !== "DELIVERY") status = "READY";
  await prisma.order.update({
    where: { id },
    data: { dueAt: date(fd, "dueAt"), notes: optStr(fd, "notes"), express: fd.get("express") === "on", ...modes, status },
  });
  revalidatePath(`/orders/${id}`);
  revalidatePath("/orders");
}
