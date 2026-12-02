"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { num, paise, str } from "@/lib/form";
import { lineAmount, round2 } from "@/lib/format";

export async function createItem(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name || (await prisma.inventoryItem.findUnique({ where: { name } }))) return;
  const quantity = Math.max(0, num(fd, "quantity"));
  await prisma.inventoryItem.create({
    data: {
      name,
      category: str(fd, "category") || "Supplies",
      unit: str(fd, "unit") || "pcs",
      quantity,
      reorderLevel: Math.max(0, num(fd, "reorderLevel")),
      unitCost: Math.max(0, paise(fd, "unitCost")),
      movements: quantity > 0 ? { create: [{ change: quantity, reason: "Opening stock" }] } : undefined,
    },
  });
  revalidatePath("/inventory");
}

export async function updateItem(id: string, fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) return;
  const clash = await prisma.inventoryItem.findUnique({ where: { name } });
  if (clash && clash.id !== id) return;
  await prisma.inventoryItem.update({
    where: { id },
    data: { name, category: str(fd, "category") || "Supplies", unit: str(fd, "unit") || "pcs", reorderLevel: Math.max(0, num(fd, "reorderLevel")), unitCost: Math.max(0, paise(fd, "unitCost")) },
  });
  revalidatePath("/inventory");
}

/** Stock in (purchase) or stock out (used / damaged). Optionally books the purchase as an expense. */
export async function adjustStock(id: string, fd: FormData) {
  const user = await requireUser();
  const qty = Math.abs(num(fd, "qty"));
  const direction = str(fd, "direction") === "out" ? -1 : 1;
  if (!qty) return;
  const item = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!item) return;
  const change = direction * qty;
  const reason = str(fd, "reason") || (direction > 0 ? "Stock purchased" : "Used");
  const asExpense = direction > 0 && fd.get("expense") === "on" && user.role === "ADMIN";

  await prisma.$transaction([
    prisma.inventoryItem.update({ where: { id }, data: { quantity: Math.max(0, round2(item.quantity + change)) } }),
    prisma.inventoryMovement.create({ data: { itemId: id, change, reason } }),
    ...(asExpense && item.unitCost > 0
      ? [prisma.expense.create({ data: { category: "Supplies", description: `${item.name} × ${qty} ${item.unit}`, amount: lineAmount(qty, item.unitCost) } })]
      : []),
  ]);
  revalidatePath("/inventory");
  if (asExpense) revalidatePath("/expenses");
}

export async function deleteItem(id: string) {
  await requireAdmin();
  await prisma.inventoryItem.delete({ where: { id } });
  revalidatePath("/inventory");
}
