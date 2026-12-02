import { PageHeader } from "@/components/ui";
import CustomerForm from "../CustomerForm";
import { createCustomer } from "../actions";

export default async function NewCustomerPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const { returnTo } = await searchParams;
  return (
    <>
      <PageHeader title="New customer" />
      <div className="card max-w-3xl"><CustomerForm action={createCustomer} returnTo={returnTo} /></div>
    </>
  );
}
