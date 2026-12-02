import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, PublicFooterLinks } from "@/components/PublicShell";
import { getPublicInfo, SITE_DESCRIPTION } from "@/lib/site";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Staff sign in",
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/login" },
};

const HIGHLIGHTS = [
  { icon: "🧾", title: "Orders & receipts", text: "Take in, track and hand back every load." },
  { icon: "👥", title: "Customers & referrals", text: "Know your regulars and reward word of mouth." },
  { icon: "📈", title: "Reports", text: "Revenue, expenses and payroll at a glance." },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const info = await getPublicInfo();
  const businessName = info.name;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-slate-50 lg:flex-row">
      <JsonLd info={info} />
      {/* Mobile header — mirrors the portal's mobile top bar */}
      <div className="flex items-center justify-center border-b border-gold-300/50 bg-cream px-4 py-2 lg:hidden">
        <img src="/logo-wide-sm.jpg" alt={businessName} className="h-12 w-auto" />
      </div>

      {/* Brand panel — same palette and logo tile as the portal sidebar */}
      <aside className="relative hidden w-[26rem] shrink-0 flex-col justify-between overflow-hidden bg-brand-800 p-10 text-brand-100 lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />

        <div className="relative">
          <img src="/logo-light.png" alt={businessName} className="w-full max-w-[220px]" />
          <div className="mt-2 text-[10px] font-medium uppercase tracking-[0.3em] text-gold-400/80">Business portal</div>
        </div>

        <div className="relative">
          <h2 className="text-3xl font-semibold leading-snug text-white">Everything your laundry runs on, in one place.</h2>
          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map((h) => (
              <li key={h.title} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10">{h.icon}</span>
                <div>
                  <div className="text-sm font-medium text-white">{h.title}</div>
                  <div className="text-sm text-brand-100/70">{h.text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative text-xs text-brand-100/50">© {new Date().getFullYear()} {businessName}</div>
      </aside>

      {/* Sign-in form */}
      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-sm">
          <div className="mb-6">
            <h1 className="page-title">Welcome back</h1>
            <p className="mt-1 text-sm text-slate-500">Sign in to manage orders, customers and reports.</p>
          </div>
          <div className="card p-6">
            <LoginForm next={next ?? "/"} />
          </div>
          <p className="mt-4 text-center text-xs text-slate-500">Trouble signing in? Ask an admin to reset your password.</p>

          <section className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-600">
            <h2 className="font-serif text-lg font-semibold text-brand-800">Looking for {businessName}?</h2>
            <p className="mt-2">
              This is the staff portal. {businessName} offers wash &amp; fold, wash &amp; iron, steam ironing and dry
              cleaning, with walk-in drop-off or home pickup and delivery.{" "}
              <Link href="/about" className="font-medium text-brand-700 underline">
                Learn more
              </Link>{" "}
              or{" "}
              <Link href="/contact" className="font-medium text-brand-700 underline">
                contact us
              </Link>
              .
            </p>
            <PublicFooterLinks className="mt-4 text-xs text-slate-500" />
          </section>
        </div>
      </main>
    </div>
  );
}
