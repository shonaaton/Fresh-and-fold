// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { lineAmount, money, orderTotals, parsePaise, percentOf, rupees } from "./format";

test("parsePaise reads typed rupees exactly", () => {
  assert.equal(parsePaise("120"), 12000);
  assert.equal(parsePaise("120.5"), 12050);
  assert.equal(parsePaise("120.50"), 12050);
  assert.equal(parsePaise("0.1"), 10);
  assert.equal(parsePaise("0.29"), 29); // 0.29 * 100 is 28.999… in floating point
  assert.equal(parsePaise("1.005"), 101); // third decimal rounds half up
  assert.equal(parsePaise("1.004"), 100);
  assert.equal(parsePaise("1,200.75"), 120075);
  assert.equal(parsePaise(" 15 "), 1500);
  assert.equal(parsePaise(".5"), 50);
  assert.equal(parsePaise("-3.25"), -325);
  assert.equal(parsePaise(42), 4200);
});

test("parsePaise rejects things that aren't amounts", () => {
  for (const bad of ["", " ", "abc", "1.2.3", "₹100", "1e3", ".", "-"]) assert.ok(Number.isNaN(parsePaise(bad)), bad);
  assert.ok(Number.isNaN(parsePaise(null)));
});

test("money shows paise as rupees", () => {
  assert.equal(money(12000), "₹120");
  assert.equal(money(12050), "₹120.50");
  assert.equal(money(5), "₹0.05");
  assert.equal(money(0), "₹0");
  assert.equal(money(12345678), "₹1,23,456.78");
  assert.equal(money(-250), "-₹2.50");
  assert.equal(money(100, "Rs "), "Rs 1");
});

test("rupees gives input-friendly numbers", () => {
  assert.equal(rupees(12050), 120.5);
  assert.equal(rupees(29), 0.29);
  assert.equal(parsePaise(String(rupees(123457))), 123457); // round-trips through a form field
});

test("percentOf and lineAmount round to the nearest paisa", () => {
  assert.equal(percentOf(12345, 10), 1235); // 1234.5 -> 1235
  assert.equal(percentOf(10000, 18), 1800);
  assert.equal(percentOf(999, 15), 150); // 149.85
  assert.equal(lineAmount(2.5, 8000), 20000);
  assert.equal(lineAmount(1.333, 12000), 15996);
  assert.equal(lineAmount(3, 1500), 4500);
});

test("orderTotals: discounts, tax, and totals stay whole and consistent", () => {
  const t = orderTotals({ lineAmounts: [20000, 4500], referralPercent: 15, manualDiscount: 500, taxRate: 5 });
  assert.deepEqual(t, { subtotal: 24500, referralDiscount: 3675, discount: 4175, tax: 1016, total: 21341 });
  assert.equal(t.subtotal - t.discount + t.tax, t.total);

  // Discount can't exceed the subtotal, and the referral part is capped with it.
  const big = orderTotals({ lineAmounts: [1000], referralPercent: 25, manualDiscount: 5000 });
  assert.deepEqual(big, { subtotal: 1000, referralDiscount: 250, discount: 1000, tax: 0, total: 0 });

  // Negative typed discount is ignored.
  assert.equal(orderTotals({ lineAmounts: [1000], manualDiscount: -300 }).total, 1000);

  // Many small lines add up exactly (the case Float got wrong: 0.1 + 0.2 …).
  const many = orderTotals({ lineAmounts: Array(1000).fill(10) });
  assert.equal(many.total, 10000);
  for (const n of Object.values(t)) assert.ok(Number.isInteger(n));
});
