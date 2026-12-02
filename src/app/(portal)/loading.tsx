// Shown instantly while a portal page renders on the server. Having this boundary also lets
// Next.js prefetch the shell of every sidebar link, so navigation responds immediately.
export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="mb-6 h-8 w-48 rounded-lg bg-slate-200" />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 rounded-xl bg-slate-200/70" />)}
      </div>
      <div className="h-72 rounded-xl bg-slate-200/70" />
    </div>
  );
}
