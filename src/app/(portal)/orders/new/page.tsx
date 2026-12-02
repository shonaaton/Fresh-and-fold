import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { toDateInput } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import OrderForm from "./OrderForm";

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const { customer } = await searchParams;
  const [customers, services, settings] = await Promise.all([
    prisma.customer.findMany({ select: { id: true, name: true, phone: true }, orderBy: { name: "asc" } }),
    prisma.service.findMany({ where: { active: true }, select: { id: true, name: true, unit: true, price: true }, orderBy: { name: "asc" } }),
    getSettings(),
  ]);
  const due = new Date();
  due.setDate(due.getDate() + 2);

  return (
    <>
      <PageHeader title="New order" subtitle="Record clothes received at the counter." />
      <OrderForm customers={customers} services={services} currency={settings.currency} taxRate={settings.taxRate} defaultCustomerId={customer} defaultDue={toDateInput(due)} />
    </>
  );
}
