import type { Metadata } from "next";
import Link from "next/link";
import PublicShell from "@/components/PublicShell";
import { getPublicInfo, SITE_DESCRIPTION } from "@/lib/site";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "About",
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/about" },
};

const STEPS = [
  { title: "Drop off or book a pickup", text: "Bring your clothes to the shop, or ask us to collect them from your home at a time that suits you." },
  { title: "We clean and care", text: "Every item is tagged, sorted by fabric and washed, dry-cleaned or steam-ironed to the service you chose." },
  { title: "Collect or get it delivered", text: "We tell you when your order is ready. Pick it up from the shop or have it delivered to your door." },
];

export default async function AboutPage() {
  const info = await getPublicInfo();
  return (
    <PublicShell info={info}>
      <h1 className="page-title">About {info.name}</h1>
      <p className="mt-4 text-slate-700">
        {info.name} is a neighbourhood laundry and dry-cleaning service. We look after everyday wear, office clothes,
        delicate fabrics, bedding, curtains and shoes, so you get your time back and your clothes come home fresh,
        pressed and neatly folded.
      </p>

      <h2 className="mt-8 font-serif text-xl font-semibold text-brand-800">What we do</h2>
      {info.services.length ? (
        <ul className="mt-3 grid list-disc gap-1 pl-5 text-slate-700 sm:grid-cols-2">
          {info.services.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-slate-700">
          Wash &amp; fold, wash &amp; iron, steam ironing, dry cleaning, stain removal, blankets and quilts, curtains and
          shoe cleaning.
        </p>
      )}

      <h2 className="mt-8 font-serif text-xl font-semibold text-brand-800">How it works</h2>
      <ol className="mt-3 space-y-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="card flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-cream">
              {i + 1}
            </span>
            <div>
              <div className="font-medium text-slate-900">{s.title}</div>
              <div className="text-sm text-slate-600">{s.text}</div>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-8 font-serif text-xl font-semibold text-brand-800">Why customers come back</h2>
      <p className="mt-3 text-slate-700">
        Each order gets a printed receipt listing every item, the price and the date it will be ready. Regular
        customers can refer friends: the new customer gets a discount on their first order and the person who referred
        them earns a discount on a later one.
      </p>

      <p className="mt-8 text-slate-700">
        Questions or want to book a pickup?{" "}
        <Link href="/contact" className="font-medium text-brand-700 underline">
          Get in touch
        </Link>
        .
      </p>
    </PublicShell>
  );
}
