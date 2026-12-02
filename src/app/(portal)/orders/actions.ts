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
import { loadLastOrder, type RepeatOrder } from "@/lib/repeat";
import { findCustomers, type PickCustomer } from "@/lib/customer-pick";

export type OrderState = { error?: string };

/** Used by the order form to check a referral code before the order is created. */
export async function checkReferralCode(code: string, customerId: string): Promise<{ ok: boolean; message: string }> {
  await requireUser();
  if (!customerId) return { ok: false, message: "Choose the customer first." };
  const r = await validateReferralCode(code, customerId);
  return r.ok ? { ok: true, message: `Referred by ${r.referrerName}` } : { ok: false, message: r.error };
}

/** Customer search for the new-order form, so the page doesn't send every customer to the browser. */
export async function searchCustomers(q: string): Promise<PickCustomer[]> {
  await requireUser();
  return findCustomers(String(q ?? ""));
}

class OrderError extends Error {}

/**
 * Key for the Postgres advisory lock that hands out order numbers. Order creation holds it until its
 * transaction ends, so two orders saved at the same moment get consecutive numbers instead of clashing.
 * (Unlike a sequence, this needs no database change and leaves no gaps when an order fails to save.)
 */
const ORDER_NUMBER_LOCK = 724_001;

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

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ORDER_NUMBER_LOCK})`;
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
  const requested = round2(num(fd, "amount"));
  const payMethod = method(str(fd, "method"));
  const reference = optStr(fd, "reference");
  await prisma.$transaction(async (tx) => {
    // Lock the order row so two payments recorded at the same moment can't both see the old balance and overpay it.
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
    if (locked.length === 0) return;
    const order = await tx.order.findUnique({ where: { id }, include: { payments: true } });
    if (!order || order.status === "CANCELLED") return;
    const due = round2(order.total - order.payments.reduce((a, p) => a + p.amount, 0));
    const amount = Math.min(requested, due);
    if (amount <= 0) return;
    await tx.payment.create({ data: { orderId: id, amount, method: payMethod, reference } });
  });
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

export type BulkState = { message?: string; error?: string };

/** Statuses the Orders list can move many orders into at once. */
const BULK_TARGETS = ["PROCESSING", "READY"];

/**
 * Moves the ticked orders forward to PROCESSING or READY. Orders that are already
 * at or past that stage (or cancelled) are left alone and counted as skipped.
 */
export async function bulkUpdateStatus(_: BulkState, fd: FormData): Promise<BulkState> {
  await requireUser();
  const status = str(fd, "status");
  if (!BULK_TARGETS.includes(status)) return { error: "Choose Mark Processing or Mark Ready." };
  const ids = [...new Set(fd.getAll("ids").map(String).filter(Boolean))].slice(0, 300);
  if (ids.length === 0) return { error: "Tick at least one order first." };

  const orders = await prisma.order.findMany({ where: { id: { in: ids } }, select: { id: true, status: true, intake: true, returnMode: true } });
  const movable = orders.filter((o) => {
    const flow = orderFlow(o);
    const from = flow.indexOf(o.status);
    return from >= 0 && from < flow.indexOf(status);
  }).map((o) => o.id);

  if (movable.length > 0) {
    await prisma.order.updateMany({
      // Re-check the status in the update so an order moved by someone else meanwhile isn't pulled back.
      where: { id: { in: movable }, status: { in: status === "READY" ? ["PICKUP_SCHEDULED", "RECEIVED", "PROCESSING"] : ["PICKUP_SCHEDULED", "RECEIVED"] } },
      data: { status, deliveredAt: null },
    });
  }
  revalidatePath("/orders");
  movable.forEach((id) => revalidatePath(`/orders/${id}`));

  const label = status === "READY" ? "Ready" : "Processing";
  const skipped = ids.length - movable.length;
  return {
    message: `${movable.length} order${movable.length === 1 ? "" : "s"} marked ${label}.` +
      (skipped ? ` ${skipped} skipped (already ${label.toLowerCase()} or further along).` : ""),
  };
}

/** The customer's most recent non-cancelled order, for the "Repeat last order" button. */
export async function lastOrderFor(customerId: string): Promise<RepeatOrder | null> {
  await requireUser();
  return loadLastOrder(customerId);
}
