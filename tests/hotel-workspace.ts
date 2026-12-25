import assert from "node:assert/strict";
import test from "node:test";
import { tabs } from "../src/routes.ts";
import {
  hotelNavigation,
  hotelQueue,
  staffingCoverage,
  drilldown,
} from "../src/features/hotel/workspace.ts";

test("Hotel workspace navigation exposes existing role-specific routes only", () => {
  for (const role of ["hr", "lead", "admin", "prepare", "approve"]) {
    const pages = hotelNavigation(tabs[role]).flatMap((g) => g.pages);
    assert.deepEqual([...pages].sort(), [...tabs[role]].sort());
    assert.equal(new Set(pages).size, pages.length);
  }
});
test("Dashboard priority queue omits unavailable metrics and forbidden routes", () => {
  const m = {
    pendingShifts: 2,
    applicants: 7,
    pendingSheets: 0,
    pendingReviews: 1,
  };
  assert.deepEqual(
    hotelQueue(m, tabs.lead).map((r) => [r.key, r.value]),
    [
      ["pendingShifts", 2],
      ["pendingSheets", 0],
      ["pendingReviews", 1],
    ],
  );
  assert.deepEqual(hotelQueue(m, tabs.admin), []);
  assert.equal(hotelQueue({}, tabs.hr).length, 0);
});
test("Coverage distinguishes zero denominator from zero percent and never reports negative vacancies", () => {
  assert.deepEqual(staffingCoverage(0, 0), {
    capacity: 0,
    confirmed: 0,
    open: 0,
    percent: null,
  });
  assert.deepEqual(staffingCoverage(10, 8), {
    capacity: 10,
    confirmed: 8,
    open: 2,
    percent: 80,
  });
  assert.equal(staffingCoverage(4, 5).open, 0);
  assert.equal(staffingCoverage(4, 5).percent, 100);
});
test("Single-day drilldown preserves day and department without lying about a date range", () => {
  assert.deepEqual(
    drilldown({ from: "2026-03-19", to: "2026-03-19", department: "banket" }),
    { date: "2026-03-19", unit: "banket" },
  );
  assert.deepEqual(
    drilldown({ from: "2026-03-19", to: "2026-03-25", department: "banket" }),
    { date: "", unit: "banket" },
  );
});
