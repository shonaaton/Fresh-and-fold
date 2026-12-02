// ── Money ────────────────────────────────────────────────────────────────────
// Every amount of money is stored and calculated as a whole number of paise (₹1 = 100).
// People still type and read rupees: convert with parsePaise() on the way in and
// money() / rupees() on the way out. Never do arithmetic on rupee values.

/** Displays paise as rupees, e.g. 12050 -> "₹120.50", 12000 -> "₹120". */
export function money(paise: number, currency = "₹") {
  const p = Math.round(paise);
  const sign = p < 0 ? "-" : "";
  const abs = Math.abs(p);
  const whole = Math.floor(abs / 100).toLocaleString("en-IN");
  const frac = abs % 100;
  return `${sign}${currency}${whole}${frac ? `.${String(frac).padStart(2, "0")}` : ""}`;
}

/** Paise as a plain rupee number for <input> values and CSV, e.g. 12050 -> 120.5. */
export function rupees(paise: number) {
  return Math.round(paise) / 100;
}

/**
 * Rupees typed by a person ("120", "120.5", "1,200.75") -> whole paise, parsed from the text
 * so binary floating point never creeps in. A third decimal rounds half up. Returns NaN if not a number.
 */
export function parsePaise(input: string | number | null | undefined): number {
  const s = String(input ?? "").trim().replace(/,/g, "");
  const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(s);
  if (!m || (!m[2] && !m[3])) return NaN;
  const frac = (m[3] ?? "").padEnd(3, "0");
  const p = Number(m[2] || "0") * 100 + Number(frac.slice(0, 2)) + (Number(frac[2]) >= 5 ? 1 : 0);
  return m[1] === "-" ? -p : p;
}

/** `percent`% of an amount in paise, rounded to the nearest paisa. */
export function percentOf(paise: number, percent: number) {
  return Math.round((paise * percent) / 100);
}

/** Price of `quantity` units (may be fractional, e.g. 2.5 kg) at `unitPaise`, rounded to the nearest paisa. */
export function lineAmount(quantity: number, unitPaise: number) {
  return Math.round(quantity * unitPaise);
}

/**
 * An order's money in paise, from its line amounts. Used by both the new-order form (preview)
 * and createOrder() (what gets saved), so the two always agree.
 * The discount never exceeds the subtotal; tax is charged on what's left after discount.
 */
export function orderTotals({ lineAmounts, referralPercent = 0, manualDiscount = 0, taxRate = 0 }: {
  lineAmounts: number[]; referralPercent?: number; manualDiscount?: number; taxRate?: number;
}) {
  const subtotal = lineAmounts.reduce((a, n) => a + n, 0);
  const referralDiscount = percentOf(subtotal, referralPercent);
  const discount = Math.min(referralDiscount + Math.max(0, manualDiscount), subtotal);
  const tax = percentOf(subtotal - discount, taxRate);
  return { subtotal, referralDiscount: Math.min(referralDiscount, discount), discount, tax, total: subtotal - discount + tax };
}

/** For non-money decimals (quantities, stock levels): rounds to 2 places. */
export function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function orderCode(n: number) {
  return `FF-${String(n).padStart(5, "0")}`;
}

export function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** yyyy-mm-dd for <input type="date"> */
export function toDateInput(d: Date | null | undefined) {
  if (!d) return "";
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

export function currentPeriod(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** [start, end) of a "YYYY-MM" period in local time */
export function periodRange(period: string) {
  const [y, m] = period.split("-").map(Number);
  return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
}

export function periodLabel(period: string) {
  const { start } = periodRange(period);
  return start.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}
