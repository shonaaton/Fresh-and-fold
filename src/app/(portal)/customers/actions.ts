"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { optStr, str } from "@/lib/form";
import { ensureReferralCode } from "@/lib/referral";

export type CustomerState = { error?: string; saved?: boolean };

function readCustomer(fd: FormData) {
  return {
    name: str(fd, "name"),
    phone: str(fd, "phone").replace(/\s+/g, ""),
    email: optStr(fd, "email"),
    address: optStr(fd, "address"),
    notes: optStr(fd, "notes"),
  };
}

export async function createCustomer(_: CustomerState, fd: FormData): Promise<CustomerState> {
  await requireUser();
  const data = readCustomer(fd);
  if (!data.name || !data.phone) return { error: "Name and phone are required." };
  if (await prisma.customer.findUnique({ where: { phone: data.phone } })) return { error: "A customer with this phone number already exists." };
  const c = await prisma.customer.create({ data });
  await ensureReferralCode(c.id);
  revalidatePath("/customers");
  redirect(fd.get("returnTo") === "order" ? `/orders/new?customer=${c.id}` : `/customers/${c.id}`);
}

export async function updateCustomer(id: string, _: CustomerState, fd: FormData): Promise<CustomerState> {
  await requireUser();
  const data = readCustomer(fd);
  if (!data.name || !data.phone) return { error: "Name and phone are required." };
  const clash = await prisma.customer.findUnique({ where: { phone: data.phone } });
  if (clash && clash.id !== id) return { error: "Another customer already uses this phone number." };
  await prisma.customer.update({ where: { id }, data });
  revalidatePath(`/customers/${id}`);
  return { saved: true };
}

export async function deleteCustomer(id: string) {
  await requireAdmin();
  const orders = await prisma.order.count({ where: { customerId: id } });
  if (orders > 0) redirect(`/customers/${id}?error=has-orders`);
  await prisma.customer.delete({ where: { id } });
  revalidatePath("/customers");
  redirect("/customers");
}
