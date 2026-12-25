import test from "node:test";
import assert from "node:assert/strict";
import {
  managerCounts,
  managerMatches,
  managerNavigation,
  hrTabs,
} from "../public/concorde-demo/manager-view.js";

const jobs = [
  { id: 1, role: 0, slot: 0, seats: 4, phase: 0 },
  { id: 2, role: 1, slot: 1, seats: 2, phase: 1 },
  { id: 3, role: 1, slot: 1, seats: 3, phase: 5 },
  { id: 4, role: 0, slot: 0, seats: 8, phase: 0, closed: true },
  { id: 5, role: 0, slot: 0, seats: 1, phase: 7 },
];
test("Public demo manager counts use API jobs, not nominal hotel capacity", () => {
  const m = managerCounts(jobs);
  assert.equal(m.activeListings, 1);
  assert.equal(m.capacity, 4);
  assert.equal(m.applications, 3);
  assert.equal(m.inside, 1);
  assert.equal(m.exited, 1);
  assert.equal(m.calculated, 1);
});
test("Manager search combines Turkish text, slot, phase and closed state", () => {
  const roles = ["Banket", "Mutfak"],
    slots = ["İlk gün", "İkinci gün"];
  const f = (query = "", slot = "", status = "") =>
    managerMatches(jobs, { query, slot, status }, roles, slots).map(
      (j) => j.id,
    );
  assert.deepEqual(f("MUTFAK", "1", "5"), [3]);
  assert.deepEqual(f("Bafra", "", "closed"), [4]);
  assert.deepEqual(f("", "", "0"), [1]);
  assert.deepEqual(f("bulunmayacak"), []);
});
test("Manager navigation has only supported demo views and one active element", () => {
  const html = managerNavigation("attendance", managerCounts(jobs));
  for (const id of Object.keys(hrTabs))
    assert.ok(html.includes('data-pane="' + id + '"'));
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
  assert.ok(!html.includes("payroll") && !html.includes("Güvenlik"));
});
