"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type Item = { href: string; label: string; icon: string; adminOnly?: boolean };

const NAV: Item[] = [
  { href: "/", label: "Dashboard", icon: "📊" },
  { href: "/orders", label: "Orders", icon: "🧾" },
  { href: "/customers", label: "Customers", icon: "👥" },
  { href: "/services", label: "Services & Prices", icon: "🏷️" },
  { href: "/inventory", label: "Inventory", icon: "📦" },
  { href: "/payments", label: "Payments", icon: "💳", adminOnly: true },
  { href: "/expenses", label: "Expenses", icon: "💸", adminOnly: true },
  { href: "/staff", label: "Staff & Payroll", icon: "🧑‍🔧", adminOnly: true },
  { href: "/reports", label: "Reports", icon: "📈", adminOnly: true },
  { href: "/settings", label: "Settings", icon: "⚙️", adminOnly: true },
];

export default function Sidebar({ businessName, isAdmin, userName, logout }: { businessName: string; isAdmin: boolean; userName: string; logout: () => Promise<void> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((i) => isAdmin || !i.adminOnly);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <div className="no-print sticky top-0 z-30 flex items-center justify-between bg-brand-900 px-4 py-3 text-white lg:hidden">
        <span className="font-semibold">🧺 {businessName}</span>
        <button onClick={() => setOpen(!open)} className="rounded px-2 py-1 text-xl" aria-label="Menu">☰</button>
      </div>
      <aside className={`no-print fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-brand-900 text-brand-100 transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-lg">🧺</span>
          <div className="leading-tight">
            <div className="font-semibold text-white">{businessName}</div>
            <div className="text-xs text-brand-100/70">Business portal</div>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
          {items.map((i) => (
            <Link key={i.href} href={i.href} onClick={() => setOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${active(i.href) ? "bg-brand-600 text-white" : "hover:bg-white/10"}`}>
              <span className="w-5 text-center">{i.icon}</span>{i.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-white/10 p-4 text-sm">
          <div className="mb-2 truncate text-brand-100/80">Signed in as <span className="font-medium text-white">{userName}</span></div>
          <form action={logout}><button className="w-full rounded-lg bg-white/10 px-3 py-1.5 text-left hover:bg-white/20">↩ Sign out</button></form>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
    </>
  );
}
