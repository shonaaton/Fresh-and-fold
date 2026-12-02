import Link from "next/link";
import { businessJsonLd, type PublicInfo } from "@/lib/site";

export function JsonLd({ info }: { info: PublicInfo }) {
  // "<" is escaped so business details can never close the script tag.
  const json = JSON.stringify(businessJsonLd(info)).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

const NAV = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
];

export function PublicFooterLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Site" className={`flex flex-wrap gap-x-4 gap-y-1 ${className}`}>
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className="hover:underline">
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

/** Layout for the public pages (About, Contact, Privacy). */
export default function PublicShell({ info, children }: { info: PublicInfo; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-slate-50">
      <JsonLd info={info} />
      <header className="border-b border-gold-300/50 bg-cream">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-2">
          <Link href="/about" aria-label={info.name}>
            <img src="/logo-wide-sm.jpg" alt={info.name} className="h-12 w-auto" />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-4 text-sm text-brand-800">
            {NAV.slice(0, 2).map((n) => (
              <Link key={n.href} href={n.href} className="hidden hover:underline sm:inline">
                {n.label}
              </Link>
            ))}
            <Link href="/login" className="btn-secondary btn-sm">
              Staff sign in
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">{children}</main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {new Date().getFullYear()} {info.name}
          </span>
          <PublicFooterLinks />
        </div>
      </footer>
    </div>
  );
}
