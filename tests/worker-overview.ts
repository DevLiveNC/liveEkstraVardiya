import { test } from "node:test";
import assert from "node:assert/strict";
import {
  withinQrWindow,
  workerOverview,
} from "../src/features/worker/overview.ts";
test("No fake counts; approved and paid balances cannot double-count", () => {
  const base = workerOverview([], [], 100);
  assert.equal(base.estimated, 0);
  assert.equal(base.offers, 0);
  const s = workerOverview(
    [
      { id: "a", kind: "application", state: "pending", data: {} },
      { id: "a-exp", kind: "application", state: "expired", data: {} },
      { id: "o", kind: "offer", state: "sent", data: { deadline: 90 } },
      { id: "b", kind: "pay", state: "approved", data: { net: 1000 } },
      { id: "c", kind: "pay", state: "approved", data: { net: 2100 } },
      { id: "d", kind: "transfer", state: "paid", parent: "b", data: {} },
    ],
    [{ amount: 800 }],
    100,
  );
  assert.equal(s.applications, 1);
  assert.equal(s.approved, 2100);
  assert.equal(s.paid, 1000);
  assert.equal(s.estimated, 800);
});
test("QR remains unavailable outside the configured window", () => {
  const start = 1_000_000,
    end = 2_000_000;
  assert.equal(withinQrWindow(start, end, start - 60_000, 1), true);
  assert.equal(withinQrWindow(start, end, end + 60_001, 1), false);
  assert.equal(withinQrWindow(start, end, start - 60_001, 1), false);
});
