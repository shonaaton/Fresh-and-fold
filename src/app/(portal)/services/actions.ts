"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { paise, str } from "@/lib/form";
import { SERVICE_UNITS } from "@/lib/constants";

function unit(fd: FormData) {
  const u = str(fd, "unit");
  return (SERVICE_UNITS as readonly string[]).includes(u) ? u : "piece";
}

export async function createService(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const price = paise(fd, "price", -1);
  if (!name || price < 0) return;
  if (await prisma.service.findUnique({ where: { name } })) return;
  await prisma.service.create({ data: { name, unit: unit(fd), price } });
  revalidatePath("/services");
}

export async function updateService(id: string, fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const price = paise(fd, "price", -1);
  if (!name || price < 0) return;
  const clash = await prisma.service.findUnique({ where: { name } });
  if (clash && clash.id !== id) return;
  await prisma.service.update({ where: { id }, data: { name, unit: unit(fd), price, active: fd.get("active") === "on" } });
  revalidatePath("/services");
}
