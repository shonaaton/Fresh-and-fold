import { cache } from "react";
import { prisma } from "./db";

export const getSettings = cache(async () => {
  return (await prisma.setting.findUnique({ where: { id: 1 } })) ?? (await prisma.setting.create({ data: { id: 1 } }));
});
