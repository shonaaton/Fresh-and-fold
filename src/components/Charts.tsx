// Lightweight server-rendered SVG charts (no client JS). All values are money in paise.

type Series = { name: string; color: string; values: number[] };

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return Math.ceil(v / p) * p;
}

function short(n: number) {
  if (Math.abs(n) >= 100000) return `${(n / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(n));
}

export function GroupedBarChart({ labels, series, currency = "" }: { labels: string[]; series: Series[]; currency?: string }) {
  const W = 640, H = 240, padL = 44, padB = 26, padT = 10;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const groupW = (W - padL) / Math.max(1, labels.length);
  const barW = Math.min(22, (groupW * 0.7) / series.length);
  const y = (v: number) => padT + (H - padT - padB) * (1 - Math.max(0, v) / max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-slate-600">
        {series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</span>)}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Bar chart">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="#e6decc" strokeDasharray={t ? "3 3" : undefined} />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#7a725f">{currency}{short(t / 100)}</text>
          </g>
        ))}
        {labels.map((l, i) => {
          const gx = padL + i * groupW + (groupW - barW * series.length) / 2;
          return (
            <g key={l}>
              {series.map((s, j) => (
                <rect key={s.name} x={gx + j * barW} y={y(s.values[i])} width={barW - 2} height={H - padB - y(s.values[i])} fill={s.color} rx="2">
                  <title>{`${s.name} · ${l}: ${currency}${Math.round(s.values[i] / 100).toLocaleString("en-IN")}`}</title>
                </rect>
              ))}
              <text x={padL + i * groupW + groupW / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#7a725f">{l}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function HBars({ rows, currency = "", color = "#2e6a48" }: { rows: { name: string; value: number; hint?: string }[]; currency?: string; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-sm text-slate-500">No data yet.</p>;
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.name}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="truncate">{r.name}{r.hint && <span className="ml-1 text-xs text-slate-500">{r.hint}</span>}</span>
            <span className="font-medium whitespace-nowrap">{currency}{Math.round(r.value / 100).toLocaleString("en-IN")}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: color }} /></div>
        </div>
      ))}
    </div>
  );
}
