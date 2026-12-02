/**
 * Seeds the essentials: admin login, business settings, price list, starter inventory.
 * Run `npm run db:seed`. Add `--demo` (npm run db:demo) to also create sample
 * customers, orders, expenses and staff so the dashboard has something to show.
 * Safe to re-run: existing records are left alone.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const demo = process.argv.includes("--demo");

/** Money is stored in whole paise; the lists below are written in rupees for readability. */
const P = (rupees: number) => Math.round(rupees * 100);

const services = [
  { name: "Wash & Fold", unit: "kg", price: 80 },
  { name: "Wash & Iron", unit: "kg", price: 120 },
  { name: "Steam Iron (shirt/trouser)", unit: "piece", price: 15 },
  { name: "Dry Clean - Shirt", unit: "piece", price: 90 },
  { name: "Dry Clean - Suit (2 pc)", unit: "set", price: 350 },
  { name: "Dry Clean - Saree", unit: "piece", price: 250 },
  { name: "Blanket / Quilt", unit: "piece", price: 300 },
  { name: "Curtains", unit: "kg", price: 150 },
  { name: "Shoe Cleaning", unit: "pair", price: 200 },
  { name: "Stain Removal", unit: "piece", price: 60 },
];

const inventory = [
  { name: "Liquid Detergent", category: "Chemicals", unit: "litre", quantity: 40, reorderLevel: 10, unitCost: 180 },
  { name: "Fabric Softener", category: "Chemicals", unit: "litre", quantity: 20, reorderLevel: 5, unitCost: 150 },
  { name: "Stain Remover", category: "Chemicals", unit: "litre", quantity: 4, reorderLevel: 5, unitCost: 400 },
  { name: "Dry-Clean Solvent", category: "Chemicals", unit: "litre", quantity: 25, reorderLevel: 10, unitCost: 300 },
  { name: "Garment Bags", category: "Packaging", unit: "pcs", quantity: 300, reorderLevel: 100, unitCost: 4 },
  { name: "Hangers", category: "Packaging", unit: "pcs", quantity: 150, reorderLevel: 50, unitCost: 8 },
  { name: "Tag Labels", category: "Supplies", unit: "pcs", quantity: 800, reorderLevel: 200, unitCost: 0.5 },
];

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL || "admin@freshandfold.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "ChangeMe@123";

  const existingAdmin = await prisma.user.findUnique({ where: { email } });
  if (!existingAdmin) {
    await prisma.user.create({
      data: { name: "Administrator", email, role: "ADMIN", passwordHash: await bcrypt.hash(password, 10) },
    });
    console.log(`Created admin login: ${email}`);
  }

  await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  for (const s of services) {
    await prisma.service.upsert({ where: { name: s.name }, update: {}, create: { ...s, price: P(s.price) } });
  }
  for (const i of inventory) {
    await prisma.inventoryItem.upsert({ where: { name: i.name }, update: {}, create: { ...i, unitCost: P(i.unitCost) } });
  }

  if (demo) await seedDemo();
  console.log("Seed complete.");
}

function daysAgo(n: number, hour = 11) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function seedDemo() {
  if ((await prisma.order.count()) > 0) {
    console.log("Orders already exist — skipping demo data.");
    return;
  }
  const names = [
    ["Ananya Sharma", "9830011111"], ["Rahul Verma", "9830022222"], ["Priya Iyer", "9830033333"],
    ["Arjun Mehta", "9830044444"], ["Sneha Das", "9830055555"], ["Vikram Singh", "9830066666"],
    ["Meera Nair", "9830077777"], ["Karan Kapoor", "9830088888"], ["Ishita Roy", "9830099999"],
    ["Rohan Gupta", "9830012345"],
  ];
  const customers = [];
  for (const [name, phone] of names) {
    customers.push(await prisma.customer.create({ data: { name, phone, createdAt: daysAgo(170) } }));
  }
  const svc = await prisma.service.findMany();
  const methods = ["CASH", "UPI", "UPI", "CARD"];

  let number = 1;
  for (let day = 175; day >= 0; day -= 1) {
    const perDay = (day % 7 === 0 ? 1 : 2) + (day % 3);
    for (let k = 0; k < perDay; k++) {
      const c = customers[(day * 7 + k * 3) % customers.length];
      const picks = [svc[(day + k) % svc.length], svc[(day * 3 + k) % svc.length]];
      const items = picks.map((s, i) => {
        const quantity = s.unit === "kg" ? 2 + ((day + i) % 5) : 1 + ((day + k + i) % 4);
        return { serviceId: s.id, description: s.name, quantity, unitPrice: s.price, amount: Math.round(quantity * s.price) };
      });
      const subtotal = items.reduce((a, b) => a + b.amount, 0);
      const receivedAt = daysAgo(day, 9 + k * 2);
      const status = day > 3 ? "DELIVERED" : day > 1 ? "READY" : k % 2 ? "PROCESSING" : "RECEIVED";
      const paid = status === "DELIVERED" || k % 2 === 0;
      await prisma.order.create({
        data: {
          number: number++,
          customerId: c.id,
          status,
          receivedAt,
          dueAt: new Date(receivedAt.getTime() + 2 * 86400000),
          deliveredAt: status === "DELIVERED" ? new Date(receivedAt.getTime() + 2 * 86400000) : null,
          subtotal,
          total: subtotal,
          items: { create: items },
          payments: paid
            ? { create: [{ amount: subtotal, method: methods[(day + k) % methods.length], paidAt: receivedAt }] }
            : undefined,
        },
      });
    }
  }

  const staff = await Promise.all([
    prisma.staff.create({ data: { name: "Ramesh Kumar", phone: "9831000001", position: "Washer", salary: P(14000), joinedAt: daysAgo(400) } }),
    prisma.staff.create({ data: { name: "Sunita Devi", phone: "9831000002", position: "Ironing", salary: P(12000), joinedAt: daysAgo(300) } }),
    prisma.staff.create({ data: { name: "Amit Paul", phone: "9831000003", position: "Delivery", salary: P(11000), joinedAt: daysAgo(200) } }),
  ]);

  for (let m = 5; m >= 0; m--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - m);
    const period = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const at = (day: number) => new Date(d.getFullYear(), d.getMonth(), day, 12);
    await prisma.expense.createMany({
      data: [
        { date: at(1), category: "Rent", description: "Shop rent", amount: P(18000), method: "BANK" },
        { date: at(5), category: "Utilities", description: "Electricity bill", amount: P(6500 + m * 300), method: "UPI" },
        { date: at(6), category: "Utilities", description: "Water bill", amount: P(1200), method: "UPI" },
        { date: at(10), category: "Supplies", description: "Detergent & softener restock", amount: P(4200), method: "CASH" },
      ].filter((e) => e.date <= new Date()),
    });
    if (m > 0) {
      for (const s of staff) {
        await prisma.payrollRecord.create({
          data: { staffId: s.id, period, baseSalary: s.salary, netPay: s.salary, status: "PAID", paidAt: at(28) },
        });
      }
    }
  }
  console.log("Demo data created.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
