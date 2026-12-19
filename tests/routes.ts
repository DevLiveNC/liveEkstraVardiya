import { test } from "node:test";
import assert from "node:assert/strict";
import { legacyListing, pageFor, routeFor, tabs } from "../src/routes.ts";

test("Pilot routes round-trip within each permitted role", () => {
  for (const [role, pages] of Object.entries(tabs))
    for (const page of pages)
      assert.equal(pageFor(role, routeFor(role, page)), page);
  assert.equal(pageFor("gate", "/finans"), "gate");
  assert.equal(pageFor("platform", "/app/profil"), "settings");
  assert.equal(pageFor("hr", "/finans/mutabakat"), "home");
  assert.equal(routeFor("worker", "bank"), "/app");
  assert.equal(routeFor("unknown", "bank"), "/");
});

test("Existing links still route to the signed-in worker's own site", () => {
  const id = "32dc7616-18de-47ed-b451-651f93792d28";
  const path = "/ilan/kiyi/" + id;
  assert.deepEqual(legacyListing(path), { site: "kiyi", id });
  assert.equal(pageFor("worker", path, "kiyi"), "jobs");
  assert.equal(pageFor("worker", path, "tepe"), "home");
  assert.equal(pageFor("hr", path, "kiyi"), "home");
  assert.equal(legacyListing("/ilan/kiyi/../../x"), undefined);
});
