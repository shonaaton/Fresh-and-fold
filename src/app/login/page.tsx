import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-brand-800 bg-[radial-gradient(ellipse_at_top,_#2e6a48_0%,_transparent_60%)] p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-cream shadow-2xl ring-1 ring-gold-500/30">
        <div className="px-6 pb-2 pt-8 sm:px-8">
          <img src="/logo-wide-sm.jpg" alt="Fresh & Fold Laundry" className="mx-auto w-full max-w-[260px]" />
          <p className="mt-4 text-center text-sm text-slate-500">Sign in to the business portal</p>
        </div>
        <div className="px-6 pb-8 pt-4 sm:px-8">
          <LoginForm next={next ?? "/"} />
        </div>
        <div className="h-1 bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600" />
      </div>
    </div>
  );
}
