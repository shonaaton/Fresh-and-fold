import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-2xl text-white">🧺</div>
          <h1 className="text-xl font-semibold text-slate-900">Fresh &amp; Fold Laundry</h1>
          <p className="text-sm text-slate-500">Sign in to the business portal</p>
        </div>
        <LoginForm next={next ?? "/"} />
      </div>
    </div>
  );
}
