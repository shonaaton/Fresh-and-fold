import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { currentPeriod, rupees } from "@/lib/format";
import { monthlySummary, periodsBetween } from "@/lib/analytics";

export async function GET(req: NextRequest) {
  const user = await getUser();
  if (!user || user.role !== "ADMIN") return new NextResponse("Forbidden", { status: 403 });
  const ok = (p: string | null) => !!p && /^\d{4}-\d{2}$/.test(p);
  const from = ok(req.nextUrl.searchParams.get("from")) ? req.nextUrl.searchParams.get("from")! : currentPeriod();
  const to = ok(req.nextUrl.searchParams.get("to")) ? req.nextUrl.searchParams.get("to")! : currentPeriod();
  const rows = await monthlySummary(periodsBetween(from <= to ? from : to, from <= to ? to : from));
  const r2 = (paise: number) => rupees(paise).toFixed(2);
  const csv = [
    "Month,Orders,Billed,Collected,Expenses,Salaries,Net profit",
    ...rows.map((m) => [m.period, m.orders, r2(m.billed), r2(m.collected), r2(m.expenses), r2(m.salaries), r2(m.profit)].join(",")),
  ].join("\n");
  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="fresh-and-fold-${from}-to-${to}.csv"` },
  });
}
