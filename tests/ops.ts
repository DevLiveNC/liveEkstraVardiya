import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import assert from "node:assert/strict";
const suffix = randomBytes(8).toString("hex");
const source = "ops_src_" + suffix,
  target = "ops_restore_" + suffix;
process.env.PGOPTIONS = "-c search_path=" + source + ",public";
process.env.DEMO_PASSWORD = randomBytes(16).toString("hex");
const { db, settings } = await import("../server/core.ts");
assert.equal(
  settings.preview,
  undefined,
  "Restore rehearsal must never use hosted mode",
);
const { migrate, seed } = await import("../server/setup.ts");
const { application } = await import("../server/api.ts");
const now = Date.now();
const server = application(() => now).listen(0, "127.0.0.1");
await once(server, "listening");
const host = "http://127.0.0.1:" + (server.address() as { port: number }).port;
const tables = [
  "companies",
  "sites",
  "departments",
  "accounts",
  "members",
  "records",
  "vault",
  "outbox",
  "reservations",
  "pilot_demo_requests",
  "worker_onboarding",
  "worker_favorites",
  "staff_conversations",
  "staff_messages",
  "staff_notification_preferences",
  "staff_announcements",
  "staff_delivery_receipts",
  "platform_bulletins",
];
const q = await db.connect();
try {
  await q.query("create extension if not exists btree_gist with schema public");
  await q.query("create schema " + source);
  await q.query("create schema " + target);
  await migrate();
  await seed(now);
  await q.query(`insert into records(site,dept,parent,kind,state,data)
    select r.site,r.dept,r.parent,'shift','published',r.data||jsonb_build_object('title','TEST YUK '||n)
    from (select r.* from records r join sites s on s.id=r.site where s.slug='kiyi' and r.kind='shift' and r.state='published' limit 1) r,
    generate_series(1,360) n`);
  async function req(
    path: string,
    cookie = "",
    body?: Record<string, unknown>,
    origin = true,
  ) {
    return fetch(host + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        cookie,
        "content-type": "application/json",
        ...(origin ? { "x-pilot": "1" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  const rejected = await req("login", "", { login: "TEST" }, false);
  assert.equal(rejected.status, 403);
  const login = await req("login", "", {
    login: "kiyi.worker",
    slug: "kiyi",
    password: process.env.DEMO_PASSWORD,
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie")!.split(";")[0];
  const support = await (
    await req("act", cookie, { action: "chatOpen" })
  ).json();
  assert.ok(support.id);
  assert.equal(
    (
      await req("act", cookie, {
        action: "chatSend",
        id: support.id,
        nonce: "10000000-0000-4000-8000-000000000001",
        body: "TEST geri yükleme",
      })
    ).status,
    200,
  );
  const readings: number[] = [];
  for (let batch = 0; batch < 12; batch++)
    await Promise.all(
      Array.from({ length: 10 }, async (_, i) => {
        const start = performance.now();
        const res = await req(
          i % 2 ? "worker-jobs?q=TEST%20YUK&limit=20" : "view",
          cookie,
        );
        assert.equal(res.status, 200);
        const decoded = await res.json();
        if (i % 2) assert.equal(decoded.shifts.length, 20);
        else assert.ok(decoded.total >= 360 && decoded.rows.length <= 250);
        readings.push(performance.now() - start);
      }),
    );
  readings.sort((a, b) => a - b);
  const p95 = Math.round(readings[Math.ceil(readings.length * 0.95) - 1]);
  assert.ok(p95 < 1500, "Isolated p95 should stay below 1.5 s");

  // Source and destination are newly created schemas; no saved application DB is selected.
  const snapshot = new Map<string, unknown[]>();
  await q.query("begin isolation level repeatable read");
  for (const name of tables)
    snapshot.set(
      name,
      (
        await q.query(
          `select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb) rows from ${source}.${name} t`,
        )
      ).rows[0].rows,
    );
  await q.query("commit");
  await q.query("set search_path=" + target + ",public");
  for (let i = 1; i <= 10; i++)
    await q.query(
      await readFile("db/" + String(i).padStart(3, "0") + ".sql", "utf8"),
    );
  await q.query("begin");
  await q.query("set constraints all deferred");
  for (const name of tables)
    await q.query(
      `insert into ${target}.${name} select * from jsonb_populate_recordset(null::${target}.${name},$1::jsonb)`,
      [JSON.stringify(snapshot.get(name))],
    );
  const next = await q.query(
    `select setval(pg_get_serial_sequence('${target}.staff_messages','id'),coalesce((select max(id) from ${target}.staff_messages),1),true)`,
  );
  assert.ok(next.rowCount);
  await q.query("commit");
  for (const name of tables) {
    const restored = (
      await q.query(
        `select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb) rows from ${target}.${name} t`,
      )
    ).rows[0].rows;
    assert.deepEqual(
      restored,
      snapshot.get(name),
      "Restore row equality for " + name,
    );
  }
  const draft = (await q.query("select body from staff_messages limit 1"))
    .rows[0];
  assert.equal(draft.body, "TEST geri yükleme");
  assert.equal(
    (await q.query("select count(*)::int as n from sessions")).rows[0].n,
    0,
  );
  assert.equal(
    (await q.query("select count(*)::int as n from worker_recovery_codes"))
      .rows[0].n,
    0,
  );
  console.log(
    JSON.stringify({
      requests: readings.length,
      concurrency: 10,
      fixtureShifts: 360,
      p95Ms: p95,
      restoredTables: tables.length,
      restoredRows: [...snapshot.values()].reduce((n, r) => n + r.length, 0),
      sessionsRestored: 0,
    }),
  );
} finally {
  await q.query("rollback").catch(() => undefined);
  await q.query("set search_path=public");
  await q.query("drop schema if exists " + target + " cascade");
  await q.query("drop schema if exists " + source + " cascade");
  q.release();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.end();
}
