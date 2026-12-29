import { test } from "node:test";
import assert from "node:assert/strict";
import { academyCoupon } from "../lib/affiliate";

test("Academy coupon: NEWYEAR2027 through 12 Jan 2027 Pacific, then AAA10", () => {
  assert.equal(academyCoupon(Date.parse("2026-12-29T12:00:00Z")).code, "NEWYEAR2027");
  assert.equal(academyCoupon(Date.parse("2027-01-13T07:00:00Z")).code, "NEWYEAR2027"); // 11 p.m. PT on 12 Jan
  assert.deepEqual(academyCoupon(Date.parse("2027-01-13T08:30:00Z")), { code: "AAA10", off: 10, until: null });
});
