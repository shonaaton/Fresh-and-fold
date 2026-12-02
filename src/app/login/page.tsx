import { getSettings } from "@/lib/settings";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

const HIGHLIGHTS = [
  { icon: "🧾", title: "Orders & receipts", text: "Take in, track and hand back every load." },
  { icon: "👥", title: "Customers & referrals", text: "Know your regulars and reward word of mouth." },
  { icon: "📈", title: "Reports", text: "Revenue, expenses and payroll at a glance." },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const businessName = await getSettings()
    .then((s) => s.businessName || "Fresh & Fold Laundry")
    .catch(() => "Fresh & Fold Laundry");

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      {/* Mobile header — mirrors the portal's mobile top bar */}
      <div className="flex items-center gap-2 bg-brand-900 px-4 py-3 text-white lg:hidden">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500">🧺</span>
        <span className="font-semibold">{businessName}</span>
      </div>

      {/* Brand panel — same palette and logo tile as the portal sidebar */}
      <aside className="relative hidden w-[26rem] shrink-0 flex-col justify-between overflow-hidden bg-brand-900 p-10 text-brand-100 lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500 text-xl">🧺</span>
          <div className="leading-tight">
            <div className="text-lg font-semibold text-white">{businessName}</div>
            <div className="text-xs text-brand-100/70">Business portal</div>
          </div>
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
        </div>
      </main>
    </div>
  );
}
