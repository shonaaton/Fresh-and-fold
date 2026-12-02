import Link from "next/link";
import { STATUS_STYLE, statusLabel, type OrderMode } from "@/lib/constants";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
      <div className="min-w-0">
        <h1 className="page-title break-words">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex w-full flex-wrap gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
    </div>
  );
}

export function StatusBadge({ status, order }: { status: string; order?: OrderMode }) {
  return <span className={`badge ${STATUS_STYLE[status] ?? "bg-slate-100"}`}>{statusLabel(status, order)}</span>;
}

/** Small icons showing whether the order is a home pickup and/or home delivery. */
export function ModeTags({ order }: { order: OrderMode }) {
  return (
    <>
      {order.intake === "PICKUP" && <span className="badge ml-1.5 bg-violet-50 text-violet-700" title="Home pickup">🏠↗ Pickup</span>}
      {order.returnMode === "DELIVERY" && <span className="badge ml-1.5 bg-teal-50 text-teal-700" title="Home delivery">🚚 Delivery</span>}
    </>
  );
}

export function Stat({ label, value, hint, tone = "default", href }: { label: string; value: string; hint?: string; tone?: "default" | "good" | "bad" | "warn"; href?: string }) {
  const color = { default: "text-slate-900", good: "text-emerald-700", bad: "text-rose-700", warn: "text-amber-700" }[tone];
  const body = (
    <div className="card h-full p-4 transition hover:border-brand-500/40">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 break-words text-xl font-semibold sm:text-2xl ${color}`}>{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">{children}</div>;
}

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
