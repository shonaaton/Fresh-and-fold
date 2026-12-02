"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Item = { href: string; label: string; short?: string; icon: string; adminOnly?: boolean };

const NAV: Item[] = [
  { href: "/", label: "Dashboard", short: "Home", icon: "📊" },
  { href: "/orders", label: "Orders", icon: "🧾" },
  { href: "/customers", label: "Customers", icon: "👥" },
  { href: "/services", label: "Services & Prices", short: "Prices", icon: "🏷️" },
  { href: "/inventory", label: "Inventory", icon: "📦" },
  { href: "/payments", label: "Payments", icon: "💳", adminOnly: true },
  { href: "/expenses", label: "Expenses", icon: "💸", adminOnly: true },
  { href: "/staff", label: "Staff & Payroll", icon: "🧑‍🔧", adminOnly: true },
  { href: "/reports", label: "Reports", icon: "📈", adminOnly: true },
  { href: "/settings", label: "Settings", icon: "⚙️", adminOnly: true },
];

// Shortcuts in the phone bottom bar; everything else is under "More".
const TABS = ["/", "/orders", "/customers", "/services"];

export default function Sidebar({ businessName, isAdmin, userName, logout }: { businessName: string; isAdmin: boolean; userName: string; logout: () => Promise<void> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((i) => isAdmin || !i.adminOnly);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const tabs = items.filter((i) => TABS.includes(i.href));

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      {/* Phone / tablet top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-gold-300/50 bg-cream/95 px-4 py-2 backdrop-blur lg:hidden" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <Link href="/" aria-label={businessName}>
          <img src="/logo-wide-sm.jpg" alt={businessName} className="h-10 w-auto" />
        </Link>
        <button onClick={() => setOpen(!open)} className="flex h-10 w-10 items-center justify-center rounded-lg text-2xl text-brand-800 hover:bg-gold-100" aria-label="Open menu" aria-expanded={open}>☰</button>
      </header>

      <aside className={`no-print fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-brand-800 text-brand-100 shadow-2xl transition-transform duration-200 lg:w-60 lg:translate-x-0 lg:shadow-none ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="border-b border-gold-500/25 px-5 pb-4 pt-6">
          <img src="/logo-light.png" alt={businessName} className="w-full max-w-[180px]" />
          <div className="mt-2 text-[10px] font-medium uppercase tracking-[0.3em] text-gold-400/80">Business portal</div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {items.map((i) => (
            <Link key={i.href} href={i.href} onClick={() => setOpen(false)}
              className={`flex items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-sm lg:py-2 ${active(i.href) ? "border-gold-500 bg-white/10 font-medium text-white" : "border-transparent hover:bg-white/5 hover:text-white"}`}>
              <span className="w-5 text-center">{i.icon}</span>{i.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-gold-500/25 p-4 text-sm" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          <div className="mb-2 truncate text-brand-100/80">Signed in as <span className="font-medium text-gold-300">{userName}</span></div>
          <form action={logout}><button className="w-full rounded-lg bg-white/10 px-3 py-2 text-left hover:bg-white/20">↩ Sign out</button></form>
        </div>
      </aside>
      {open && <div className="no-print fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Phone bottom tab bar */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-gold-300/50 bg-brand-800 text-brand-100 lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {tabs.map((i) => (
          <Link key={i.href} href={i.href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active(i.href) ? "text-gold-400" : "text-brand-100/80"}`}>
            <span className="text-lg leading-none">{i.icon}</span>{i.short ?? i.label}
          </Link>
        ))}
        <button onClick={() => setOpen(true)} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${open ? "text-gold-400" : "text-brand-100/80"}`}>
          <span className="text-lg leading-none">☰</span>More
        </button>
      </nav>
    </>
  );
}
