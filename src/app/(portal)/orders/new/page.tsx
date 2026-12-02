import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { toDateInput } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { loadLastOrder } from "@/lib/repeat";
import { findCustomers, getPickCustomer } from "@/lib/customer-pick";
import OrderForm from "./OrderForm";

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ customer?: string; repeat?: string }> }) {
  const { customer, repeat } = await searchParams;
  // Only the chosen customer and a first page of recent customers are sent; the form searches the rest on the server.
  const [initialCustomer, recent, services, settings] = await Promise.all([
    customer ? getPickCustomer(customer) : null,
    findCustomers(""),
    prisma.service.findMany({ where: { active: true }, select: { id: true, name: true, unit: true, price: true }, orderBy: { name: "asc" } }),
    getSettings(),
  ]);
  // "Repeat last order" from the customer page: start the form filled in with their last order.
  const repeatOrder = repeat && initialCustomer ? await loadLastOrder(initialCustomer.id) : null;
  const due = new Date();
  due.setDate(due.getDate() + 2);

  return (
    <>
      <PageHeader title="New order" subtitle="Record clothes received at the counter." />
      <OrderForm initialCustomer={initialCustomer} recent={recent} services={services} currency={settings.currency} taxRate={settings.taxRate} defaultDue={toDateInput(due)} repeat={repeatOrder} />
    </>
  );
}
