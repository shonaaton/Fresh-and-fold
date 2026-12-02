import type { Metadata } from "next";
import Link from "next/link";
import PublicShell from "@/components/PublicShell";
import { getPublicInfo } from "@/lib/site";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Privacy",
  description: "What customer information Fresh & Fold Laundry keeps, why, and how to ask for it to be corrected or deleted.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const info = await getPublicInfo();
  const h2 = "mt-8 font-serif text-xl font-semibold text-brand-800";
  return (
    <PublicShell info={info}>
      <h1 className="page-title">Privacy</h1>
      <p className="mt-4 text-slate-700">
        This page explains what information {info.name} keeps about customers, why we keep it and the choices you have.
      </p>

      <h2 className={h2}>What we collect</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-700">
        <li>Your name and phone number, so we can identify your orders and tell you when they are ready.</li>
        <li>Your address and email, if you give them, for home pickup, delivery and receipts.</li>
        <li>Your orders: the items, services, prices, payments and any notes about care or stains.</li>
        <li>Who referred you, if you joined through a referral, so the right discounts can be applied.</li>
      </ul>

      <h2 className={h2}>How we use it</h2>
      <p className="mt-3 text-slate-700">
        We use this information only to run our laundry service: taking in and returning your clothes, arranging
        pickups and deliveries, issuing receipts, keeping track of payments and keeping our business accounts. We do
        not sell your information or share it with advertisers.
      </p>

      <h2 className={h2}>Who can see it</h2>
      <p className="mt-3 text-slate-700">
        Your details are stored in our private business portal, which only our staff can open with their own login.
        Front-desk staff see what they need to handle orders; financial records are limited to administrators. The
        portal is hosted with reputable cloud providers that store the data securely on our behalf.
      </p>

      <h2 className={h2}>How long we keep it</h2>
      <p className="mt-3 text-slate-700">
        We keep order and payment records for as long as we need them for our accounts and any legal requirements. You
        can ask us to remove your contact details at any time once you have no open orders or balance due.
      </p>

      <h2 className={h2}>Your choices</h2>
      <p className="mt-3 text-slate-700">
        You can ask to see the information we hold about you, correct it, or have it deleted. Just{" "}
        <Link href="/contact" className="font-medium text-brand-700 underline">
          contact us
        </Link>{" "}
        or speak to us at the shop.
      </p>
    </PublicShell>
  );
}
