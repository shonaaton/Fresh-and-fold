-- ============================================================================
-- Money: Float rupees  ->  Int paise   (₹1 = 100)
-- ============================================================================
-- Run this INSTEAD of `npm run db:push` for this release. db push would change the
-- column types without multiplying by 100, so ₹120.50 would become ₹1.21.
--
-- How to run (see docs/money-to-paise.md for the full checklist):
--   1. In Neon, create a branch of the production database (an instant copy, also your backup).
--   2. Run PART A on the branch and read the results.
--   3. Run PART B on the branch, check PART C, try the app (preview deploy) against the branch.
--   4. At closing time: PART B on production, then deploy the new code straight away.
--
-- Rollback: restore production from the Neon branch made in step 1 and redeploy the previous build.
-- ============================================================================


-- ── PART A · Before: read-only report ────────────────────────────────────────
-- not_whole_paise: values with real extra decimals (e.g. 12.345); they will be rounded to the nearest paisa.
--   Tiny float noise such as 0.30000000000000004 is not counted here and converts cleanly (tested: -> 30 paise).
-- max_abs: must stay below 21,474,836.47 (the largest amount an Int column holds, in rupees).
SELECT col, rows, not_whole_paise, max_abs, sum_rupees FROM (
  SELECT 'Service.price' AS col, COUNT(*) AS rows, COUNT(*) FILTER (WHERE ROUND("price"::numeric, 2) <> "price"::numeric) AS not_whole_paise, MAX(ABS("price")) AS max_abs, SUM("price"::numeric) AS sum_rupees FROM "Service"
  UNION ALL SELECT 'Order.subtotal', COUNT(*), COUNT(*) FILTER (WHERE ROUND("subtotal"::numeric, 2) <> "subtotal"::numeric), MAX(ABS("subtotal")), SUM("subtotal"::numeric) FROM "Order"
  UNION ALL SELECT 'Order.discount', COUNT(*), COUNT(*) FILTER (WHERE ROUND("discount"::numeric, 2) <> "discount"::numeric), MAX(ABS("discount")), SUM("discount"::numeric) FROM "Order"
  UNION ALL SELECT 'Order.tax', COUNT(*), COUNT(*) FILTER (WHERE ROUND("tax"::numeric, 2) <> "tax"::numeric), MAX(ABS("tax")), SUM("tax"::numeric) FROM "Order"
  UNION ALL SELECT 'Order.total', COUNT(*), COUNT(*) FILTER (WHERE ROUND("total"::numeric, 2) <> "total"::numeric), MAX(ABS("total")), SUM("total"::numeric) FROM "Order"
  UNION ALL SELECT 'Order.referralDiscount', COUNT(*), COUNT(*) FILTER (WHERE ROUND("referralDiscount"::numeric, 2) <> "referralDiscount"::numeric), MAX(ABS("referralDiscount")), SUM("referralDiscount"::numeric) FROM "Order"
  UNION ALL SELECT 'OrderItem.unitPrice', COUNT(*), COUNT(*) FILTER (WHERE ROUND("unitPrice"::numeric, 2) <> "unitPrice"::numeric), MAX(ABS("unitPrice")), SUM("unitPrice"::numeric) FROM "OrderItem"
  UNION ALL SELECT 'OrderItem.amount', COUNT(*), COUNT(*) FILTER (WHERE ROUND("amount"::numeric, 2) <> "amount"::numeric), MAX(ABS("amount")), SUM("amount"::numeric) FROM "OrderItem"
  UNION ALL SELECT 'Payment.amount', COUNT(*), COUNT(*) FILTER (WHERE ROUND("amount"::numeric, 2) <> "amount"::numeric), MAX(ABS("amount")), SUM("amount"::numeric) FROM "Payment"
  UNION ALL SELECT 'InventoryItem.unitCost', COUNT(*), COUNT(*) FILTER (WHERE ROUND("unitCost"::numeric, 2) <> "unitCost"::numeric), MAX(ABS("unitCost")), SUM("unitCost"::numeric) FROM "InventoryItem"
  UNION ALL SELECT 'Expense.amount', COUNT(*), COUNT(*) FILTER (WHERE ROUND("amount"::numeric, 2) <> "amount"::numeric), MAX(ABS("amount")), SUM("amount"::numeric) FROM "Expense"
  UNION ALL SELECT 'Staff.salary', COUNT(*), COUNT(*) FILTER (WHERE ROUND("salary"::numeric, 2) <> "salary"::numeric), MAX(ABS("salary")), SUM("salary"::numeric) FROM "Staff"
  UNION ALL SELECT 'PayrollRecord.baseSalary', COUNT(*), COUNT(*) FILTER (WHERE ROUND("baseSalary"::numeric, 2) <> "baseSalary"::numeric), MAX(ABS("baseSalary")), SUM("baseSalary"::numeric) FROM "PayrollRecord"
  UNION ALL SELECT 'PayrollRecord.bonus', COUNT(*), COUNT(*) FILTER (WHERE ROUND("bonus"::numeric, 2) <> "bonus"::numeric), MAX(ABS("bonus")), SUM("bonus"::numeric) FROM "PayrollRecord"
  UNION ALL SELECT 'PayrollRecord.deductions', COUNT(*), COUNT(*) FILTER (WHERE ROUND("deductions"::numeric, 2) <> "deductions"::numeric), MAX(ABS("deductions")), SUM("deductions"::numeric) FROM "PayrollRecord"
  UNION ALL SELECT 'PayrollRecord.netPay', COUNT(*), COUNT(*) FILTER (WHERE ROUND("netPay"::numeric, 2) <> "netPay"::numeric), MAX(ABS("netPay")), SUM("netPay"::numeric) FROM "PayrollRecord"
) t ORDER BY col;


-- ── PART B · The migration (one transaction: all or nothing) ─────────────────
-- Each value is rounded to 2 decimals as an exact numeric (half away from zero), then × 100.
-- If any value is too big for an Int, the whole transaction fails and nothing changes.
BEGIN;

CREATE TEMP TABLE money_before ON COMMIT DROP AS
  SELECT 'Order.total' AS col, SUM(ROUND("total"::numeric, 2) * 100) AS paise FROM "Order"
  UNION ALL SELECT 'OrderItem.amount', SUM(ROUND("amount"::numeric, 2) * 100) FROM "OrderItem"
  UNION ALL SELECT 'Payment.amount', SUM(ROUND("amount"::numeric, 2) * 100) FROM "Payment"
  UNION ALL SELECT 'Expense.amount', SUM(ROUND("amount"::numeric, 2) * 100) FROM "Expense"
  UNION ALL SELECT 'PayrollRecord.netPay', SUM(ROUND("netPay"::numeric, 2) * 100) FROM "PayrollRecord";

ALTER TABLE "Service"
  ALTER COLUMN "price" TYPE integer USING (ROUND("price"::numeric, 2) * 100)::integer;

ALTER TABLE "Order"
  ALTER COLUMN "discount" DROP DEFAULT,
  ALTER COLUMN "tax" DROP DEFAULT,
  ALTER COLUMN "referralDiscount" DROP DEFAULT,
  ALTER COLUMN "subtotal"         TYPE integer USING (ROUND("subtotal"::numeric, 2) * 100)::integer,
  ALTER COLUMN "discount"         TYPE integer USING (ROUND("discount"::numeric, 2) * 100)::integer,
  ALTER COLUMN "tax"              TYPE integer USING (ROUND("tax"::numeric, 2) * 100)::integer,
  ALTER COLUMN "total"            TYPE integer USING (ROUND("total"::numeric, 2) * 100)::integer,
  ALTER COLUMN "referralDiscount" TYPE integer USING (ROUND("referralDiscount"::numeric, 2) * 100)::integer,
  ALTER COLUMN "discount" SET DEFAULT 0,
  ALTER COLUMN "tax" SET DEFAULT 0,
  ALTER COLUMN "referralDiscount" SET DEFAULT 0;

ALTER TABLE "OrderItem"
  ALTER COLUMN "unitPrice" TYPE integer USING (ROUND("unitPrice"::numeric, 2) * 100)::integer,
  ALTER COLUMN "amount"    TYPE integer USING (ROUND("amount"::numeric, 2) * 100)::integer;

ALTER TABLE "Payment"
  ALTER COLUMN "amount" TYPE integer USING (ROUND("amount"::numeric, 2) * 100)::integer;

ALTER TABLE "InventoryItem"
  ALTER COLUMN "unitCost" DROP DEFAULT,
  ALTER COLUMN "unitCost" TYPE integer USING (ROUND("unitCost"::numeric, 2) * 100)::integer,
  ALTER COLUMN "unitCost" SET DEFAULT 0;

ALTER TABLE "Expense"
  ALTER COLUMN "amount" TYPE integer USING (ROUND("amount"::numeric, 2) * 100)::integer;

ALTER TABLE "Staff"
  ALTER COLUMN "salary" TYPE integer USING (ROUND("salary"::numeric, 2) * 100)::integer;

ALTER TABLE "PayrollRecord"
  ALTER COLUMN "bonus" DROP DEFAULT,
  ALTER COLUMN "deductions" DROP DEFAULT,
  ALTER COLUMN "baseSalary" TYPE integer USING (ROUND("baseSalary"::numeric, 2) * 100)::integer,
  ALTER COLUMN "bonus"      TYPE integer USING (ROUND("bonus"::numeric, 2) * 100)::integer,
  ALTER COLUMN "deductions" TYPE integer USING (ROUND("deductions"::numeric, 2) * 100)::integer,
  ALTER COLUMN "netPay"     TYPE integer USING (ROUND("netPay"::numeric, 2) * 100)::integer,
  ALTER COLUMN "bonus" SET DEFAULT 0,
  ALTER COLUMN "deductions" SET DEFAULT 0;

-- Shared login throttle from the previous change (same shape Prisma expects), if not created yet.
CREATE TABLE IF NOT EXISTS "LoginAttempt" (
  "key"   TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  "until" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("key")
);
CREATE INDEX IF NOT EXISTS "LoginAttempt_until_idx" ON "LoginAttempt"("until");

-- Safety net: abort (and change nothing) if any key total moved.
DO $$
DECLARE bad text;
BEGIN
  SELECT string_agg(b.col || ' before ' || b.paise || ' after ' || a.paise, '; ') INTO bad
  FROM money_before b
  JOIN (
    SELECT 'Order.total' AS col, SUM("total")::numeric AS paise FROM "Order"
    UNION ALL SELECT 'OrderItem.amount', SUM("amount")::numeric FROM "OrderItem"
    UNION ALL SELECT 'Payment.amount', SUM("amount")::numeric FROM "Payment"
    UNION ALL SELECT 'Expense.amount', SUM("amount")::numeric FROM "Expense"
    UNION ALL SELECT 'PayrollRecord.netPay', SUM("netPay")::numeric FROM "PayrollRecord"
  ) a USING (col)
  WHERE COALESCE(a.paise, 0) <> COALESCE(b.paise, 0);
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Money totals changed during migration, rolling back: %', bad;
  END IF;
END $$;

COMMIT;


-- ── PART C · After: read-only checks ─────────────────────────────────────────
-- 1. Column types: every row should say "integer".
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE (table_name, column_name) IN (
  ('Service','price'), ('Order','subtotal'), ('Order','discount'), ('Order','tax'), ('Order','total'), ('Order','referralDiscount'),
  ('OrderItem','unitPrice'), ('OrderItem','amount'), ('Payment','amount'), ('InventoryItem','unitCost'), ('Expense','amount'),
  ('Staff','salary'), ('PayrollRecord','baseSalary'), ('PayrollRecord','bonus'), ('PayrollRecord','deductions'), ('PayrollRecord','netPay'))
ORDER BY table_name, column_name;

-- 2. Orders whose parts don't add up to the total (usually off by 1 paisa from old float rounding).
--    These are REPORTED, not fixed: the stored total is what the customer was billed.
SELECT "number", "subtotal", "discount", "tax", "total", "subtotal" - "discount" + "tax" - "total" AS off_by_paise
FROM "Order" WHERE "subtotal" - "discount" + "tax" <> "total" ORDER BY "number";

-- 3. Orders whose item lines don't add up to the subtotal.
SELECT o."number", o."subtotal", SUM(i."amount") AS items_sum, o."subtotal" - SUM(i."amount") AS off_by_paise
FROM "Order" o JOIN "OrderItem" i ON i."orderId" = o."id"
GROUP BY o."id" HAVING o."subtotal" <> SUM(i."amount") ORDER BY o."number";

-- 4. Orders paid more than their total (should be none).
SELECT o."number", o."total", SUM(p."amount") AS paid
FROM "Order" o JOIN "Payment" p ON p."orderId" = o."id"
GROUP BY o."id" HAVING SUM(p."amount") > o."total" ORDER BY o."number";

-- 5. Spot check: the 5 latest orders shown in rupees, compare with the old app or receipts.
SELECT "number", "total" / 100.0 AS total_rupees FROM "Order" ORDER BY "number" DESC LIMIT 5;
