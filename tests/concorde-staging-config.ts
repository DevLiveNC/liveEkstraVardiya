import { test } from "node:test";
import { equal, throws } from "node:assert/strict";
import { config } from "../server/config.ts";

const local = {
  CONCORDE_PRIVATE_STAGING: "1",
  DATABASE_URL: "postgres://fixture:fixture@127.0.0.1/livestaff_concorde_staging",
};
const hosted = {
  NODE_ENV: "production",
  VERCEL: "1",
  VERCEL_ENV: "production",
  LIVE_STAFF_MODE: "production",
  VERCEL_URL: "live-ekstra-0123456789-devlivencs-projects.vercel.app",
  PREVIEW_ACCESS_KEY: "a".repeat(64),
  APP_KEY: "b".repeat(64),
  DATABASE_URL: "postgres://fixture:fixture@db.example.com/livestaff_production?sslmode=verify-full",
};

test("local private mode only accepts the dedicated loopback database", () => {
  equal(config(local).concordeStaging, true);
  equal(config({ ...local, LIVE_STAFF_MODE: "local" }).concordeStaging, true);
  throws(() => config({ ...local, DATABASE_URL: hosted.DATABASE_URL }));
  throws(() => config({ ...local, DATABASE_URL: local.DATABASE_URL.replace("_concorde_staging", "_dev") }));
});
test("the dedicated test database requires explicit opt-in", () => {
  throws(() => config({ DATABASE_URL: local.DATABASE_URL }));
  throws(() => config({ ...local, CONCORDE_PRIVATE_STAGING: "0" }));
});
test("hosted production still has its protected pilot configuration", () => {
  const result = config(hosted);
  equal(result.concordeStaging, undefined);
  equal(result.db.database, "livestaff_production");
  equal(result.preview?.origins.includes("https://live-ekstra.vercel.app"), true);
});
test("Vercel and production explicitly reject private mode", () => {
  throws(() => config({ ...hosted, CONCORDE_PRIVATE_STAGING: "1" }));
  throws(() => config({ ...local, VERCEL: "1" }));
  throws(() => config({ ...local, NODE_ENV: "production" }));
});
test("private setup cannot use hosted or default-demo credentials", () => {
  throws(() => config({ ...local, DEMO_PASSWORD: "fixture" }));
  throws(() => config({ ...local, PREVIEW_ACCESS_KEY: "a".repeat(64) }));
  throws(() => config({ ...local, DIRECT_URL: hosted.DATABASE_URL }));
  throws(() => config(local, true));
});
