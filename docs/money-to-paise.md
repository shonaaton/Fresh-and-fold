# Switching money from rupees (Float) to paise (Int)

From this release every amount of money is stored as a whole number of **paise** (₹120.50 is stored as `12050`).
People still type and see rupees; the conversion happens in `src/lib/format.ts` (`parsePaise`, `money`, `rupees`).

The database and the code must change **together**: old code on the new columns would read ₹150 as ₹1.50,
and new code on the old columns would show ₹150 as ₹15,000. So this needs a short quiet window.

> **Do not run `npm run db:push` against the existing database for this release.**
> It would change the column types without multiplying by 100. Use the SQL file below instead.
> (A brand-new empty database is fine: `npm run setup` creates the new schema directly.)

## 1. Rehearse on a copy (any time before)

1. In the Neon console, **create a branch** of the production database. Copy its connection strings.
2. Open the branch's SQL editor and run **PART A** of `prisma/manual-migrations/2026-12-money-to-paise.sql`.
   - `max_abs` must be under 21,474,836.47 for every column.
   - `not_whole_paise` shows how many values already had float drift; they'll be rounded to the nearest paisa.
3. Run **PART B**. It either finishes completely or changes nothing.
4. Run **PART C** and read the results:
   - every column type should be `integer`;
   - list 2 and 3 (orders that are off by a paisa) are expected to be short or empty. Note them; don't "fix" totals customers were billed;
   - list 4 (overpaid orders) should be empty.
5. Deploy this branch to a **Vercel preview** with `DATABASE_URL` / `DIRECT_URL` pointing at the Neon branch.
   Check: a few old orders and receipts match what you remember; create an order with a discount and kg items;
   record a part payment; Payments, Expenses, Reports, Staff & Payroll and Inventory show sensible amounts; the CSV export.
6. Optional: run `npx tsx` on the read-only comparison script from the review to double-check customer totals and reports.

## 2. Switch over (after closing, ~10 minutes)

1. Make sure nobody is using the portal.
2. In Neon, **create a fresh branch** of production named e.g. `before-paise` — this is your backup.
3. Run **PART B** on production, then **PART C**.
4. Immediately **deploy** this code to production (merge and let Vercel deploy, or promote the tested preview
   after pointing it at production env vars).
5. Spot-check: open today's orders, a receipt, the dashboard.

## Rollback

Restore production from the `before-paise` branch in Neon, then redeploy the previous production build in Vercel.
Anything entered after the switch-over would need re-entering, which is why the check in step 5 is done right away.

## For developers

- Store and compute in paise; never do arithmetic on rupee numbers.
- Read form amounts with `paise(fd, "field")` (`src/lib/form.ts`).
- Show amounts with `money(paise, currency)`; fill `<input>` values with `rupees(paise)`.
- Percentages and quantities (`taxRate`, `percent`, item/stock quantities) stay `Float`.
- Order totals come from `orderTotals()`, shared by the order form and `createOrder()`.
- `npm test` runs the money tests.
