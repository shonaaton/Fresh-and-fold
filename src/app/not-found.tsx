import Link from "next/link";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-slate-50 p-4">
      <div className="card max-w-sm text-center">
        <h1 className="page-title">Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">There is nothing at this address.</p>
        <div className="mt-4 flex justify-center gap-2">
          <Link href="/" className="btn-primary">
            Go to portal
          </Link>
          <Link href="/about" className="btn-secondary">
            About us
          </Link>
        </div>
      </div>
    </main>
  );
}
