import type { Metadata } from "next";
import PublicShell from "@/components/PublicShell";
import { getPublicInfo } from "@/lib/site";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Contact",
  description: "Phone, email and address for Fresh & Fold Laundry. Book a home pickup or ask about an order.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const info = await getPublicInfo();
  const rows = [
    info.phone && { label: "Phone", value: info.phone, href: `tel:${info.phone.replace(/\s+/g, "")}` },
    info.email && { label: "Email", value: info.email, href: `mailto:${info.email}` },
    info.address && { label: "Address", value: info.address },
  ].filter(Boolean) as { label: string; value: string; href?: string }[];

  return (
    <PublicShell info={info}>
      <h1 className="page-title">Contact {info.name}</h1>
      <p className="mt-4 text-slate-700">
        We are happy to help with bookings, prices and questions about an order. The quickest way to reach us is by
        phone during shop hours; you can also email us or simply drop in.
      </p>

      <div className="card mt-6">
        {rows.length ? (
          <dl className="space-y-3">
            {rows.map((r) => (
              <div key={r.label}>
                <dt className="label">{r.label}</dt>
                <dd className="whitespace-pre-line text-slate-900">
                  {r.href ? (
                    <a href={r.href} className="text-brand-700 underline">
                      {r.value}
                    </a>
                  ) : (
                    r.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-slate-700">Please visit the shop or ask a member of staff for our current phone number and email.</p>
        )}
      </div>

      <h2 className="mt-8 font-serif text-xl font-semibold text-brand-800">Booking a home pickup</h2>
      <p className="mt-3 text-slate-700">
        Call or message us with your name, address and a convenient time. We will collect your clothes, give you a
        receipt with the expected ready date, and let you know when they are ready. You can collect them from the shop
        or have them delivered back to your home.
      </p>

      <h2 className="mt-8 font-serif text-xl font-semibold text-brand-800">Questions about an order</h2>
      <p className="mt-3 text-slate-700">
        Have your receipt or the phone number you used for the order handy and we can tell you its status straight away:
        received, being processed, ready, out for delivery or completed.
      </p>
    </PublicShell>
  );
}
