import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { config } from "../server/config.ts";
import type { Body, Row } from "../server/core.ts";

const env = process.env;
assert.equal(
  env.CONCORDE_ALLOW_SYNTHETIC_LOAD_TEST,
  "1",
  "Only run against a fresh, throwaway local Concorde test database.",
);
assert.equal(config(env).concordeStaging, true);
const { db, digest, minute } = await import("../server/core.ts");
const { bootstrapConcorde, verifyConcordeBootstrap } =
  await import("../server/concorde-staging.ts");
const { application } = await import("../server/api.ts");

test(
  "Concorde: isolated bootstrap, private recruitment, atomic shared-network QR load",
  { timeout: 90000 },
  async (t) => {
    const temp = await mkdtemp(join(tmpdir(), "concorde-fixture-"));
    t.after(() => rm(temp, { recursive: true, force: true }));
    t.after(() => db.end());
    assert.throws(() => config({ ...env, VERCEL: "1" }));
    assert.throws(() =>
      config({ ...env, CONCORDE_PRIVATE_STAGING: undefined }),
    );
    const roles = (["admin", "hr", "lead", "gate"] as const).map((role) => ({
      role,
      login: "test." + role,
      display: "TEST " + role.toUpperCase(),
      password: randomBytes(22).toString("hex"),
    }));
    const file = join(temp, "operators.json");
    await writeFile(file, JSON.stringify(roles), { mode: 0o600 });
    await bootstrapConcorde(file);
    await verifyConcordeBootstrap();
    await assert.rejects(() => bootstrapConcorde(file), /boş/);

    let now = Date.parse("2026-03-20T18:43:00Z");
    const server = application(() => now).listen(0, "127.0.0.1");
    t.after(
      () =>
        new Promise<void>((done, reject) =>
          server.close((e) => (e ? reject(e) : done())),
        ),
    );
    await once(server, "listening");
    const host =
      "http://127.0.0.1:" + (server.address() as { port: number }).port;
    const raw = async (path: string, cookie = "", payload?: Body) =>
      fetch(host + "/api/" + path, {
        method: payload ? "POST" : "GET",
        body: payload ? JSON.stringify(payload) : undefined,
        headers: { cookie, "content-type": "application/json", "x-pilot": "1" },
      });
    const session = () => {
      let cookie = "";
      async function req(path: string, payload?: Body, status = 200) {
        const r = await raw(path, cookie, payload);
        if (r.headers.has("set-cookie"))
          cookie = r.headers.get("set-cookie")!.split(";")[0];
        const data = await r.json();
        assert.equal(
          r.status,
          status,
          path + "/" + payload?.action + " " + data.error,
        );
        return data;
      }
      return {
        req,
        cookie: () => cookie,
        act: (action: string, id?: string, payload?: Body, status = 200) =>
          req("act", { action, id, ...payload }, status),
        rows: async (kind: string) =>
          ((await req("view")).rows as Row[]).filter(
            (row) => row.kind === kind,
          ),
      };
    };
    const make = async (role: (typeof roles)[number]["role"]) => {
      const { login, password } = roles.find((item) => item.role === role)!;
      const s = session();
      await s.req("login", { login, password, slug: "concorde" });
      return { ...s, password };
    };
    const anon = session();
    assert.equal((await anon.req("access")).privateSite, "concorde");
    await anon.req("view", undefined, 401);
    await anon.req("portal/kiyi", undefined, 403);
    const admin = await make("admin");
    const hr = await make("hr");
    const lead = await make("lead");
    const gate = await make("gate");
    await admin.act(
      "openSite",
      undefined,
      { slug: "wrong", password: admin.password },
      403,
    );
    await admin.act("rule", undefined, {
      password: admin.password,
      since: "2026-03-01T12:00",
      holiday: 0,
      night: 0,
      overtime: 0,
      addition: 0,
      dates: [],
    });
    const worker = session();
    await worker.req("login", {
      register: true,
      name: "TEST ADAY",
      login: "test.applicant",
      password: randomBytes(22).toString("hex"),
      slug: "concorde",
    });
    await worker.act("account", undefined, {}, 403);
    const stamp = (delta: number) =>
      new Date(now + delta * minute).toISOString();
    const request = await lead.act("request", undefined, {
      positions: [
        {
          title: "Test banket ekibi",
          capacity: 150,
          rate: 45000,
          mode: "shift",
        },
      ],
      budget: 7_000_000,
      venue: "Örnek çalışma alanı",
      dress: "Test",
      shuttle: "Yok",
      meeting: "Test kapısı",
      terms: "Yalnız kabul testi",
      break: 0,
      start: stamp(5),
      end: stamp(65),
      deadline: stamp(4),
    });
    await lead.act("submit", request.id);
    await hr.act("publish", request.id);
    const { site, shifts } = await anon.req("portal/concorde");
    assert.equal(site.zone, "Asia/Nicosia");
    assert.equal(shifts.length, 1);
    const shift = shifts[0];
    await worker.act("apply", shift.id, {}, 409);
    const profile = await worker.act("profile", undefined, {
      contact: "aday@example.invalid",
      experience: "Test",
      availability: "Test",
      skills: "Test",
    });
    const candidateApplication = await worker.act("apply", shift.id);
    await hr.act("decide", candidateApplication.id, { decision: "offer" }, 409);
    await hr.act("review", profile.id, {
      approve: true,
      contract: true,
      notice: true,
      permit: true,
      papers: true,
    });
    const image = (
      await sharp({
        create: { width: 10, height: 10, channels: 3, background: "white" },
      })
        .png()
        .toBuffer()
    ).toString("base64");
    const doc = await worker.act("document", undefined, {
      image,
      title: "SENTETİK TEST BELGESİ",
      until: stamp(1500),
    });
    await hr.act("reviewDoc", doc.id, { approve: true });
    await hr.act("decide", candidateApplication.id, { decision: "offer" });
    const offer = (await worker.rows("offer")).find(
      (row) => row.parent === candidateApplication.id,
    )!;
    await worker.act("respond", offer.id, { accept: true });
    const assignment = (await worker.rows("assignment"))[0];
    assert.ok(assignment);

    if (env.CHROMIUM_PATH) {
      const { chromium } = await import("playwright");
      const browser = await chromium.launch({
        executablePath: env.CHROMIUM_PATH,
        args: ["--no-sandbox"],
      });
      try {
        for (const width of [390, 1280]) {
          const page = await browser.newPage({
            viewport: { width, height: 900 },
            serviceWorkers: "block",
          });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(e.message));
          const firstResponse = await page.goto(host + "/ilanlar", {
            waitUntil: "domcontentloaded",
          });
          assert.equal(
            firstResponse?.headers()["x-robots-tag"],
            "noindex, nofollow, noarchive",
          );
          await page
            .getByRole("heading", { name: "Test banket ekibi" })
            .waitFor();
          assert.equal(
            await page.getByText("Kıyı Grand", { exact: true }).count(),
            0,
          );
          assert.equal(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            true,
          );
          await page
            .getByRole("link", { name: "İlanı incele ve giriş yap" })
            .click();
          await page
            .getByRole("heading", { name: "Test banket ekibi" })
            .waitFor();
          const facility = page.getByLabel("Tesis kodu");
          assert.equal(await facility.inputValue(), "concorde");
          assert.equal(await facility.getAttribute("readonly"), "");
          await page.goto(host + "/giris");
          await page
            .getByRole("heading", { name: "Concorde Luxury Resort" })
            .waitFor();
          await page.getByLabel("Kullanıcı adı").fill("test.hr");
          await page.getByLabel("Parola", { exact: true }).fill(hr.password);
          await page.getByRole("button", { name: "Devam et" }).click();
          await page.waitForURL(/\/otel(?:\/|$)/);
          assert.equal(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            true,
          );
          assert.deepEqual(errors, []);
          await page.close();
          t.diagnostic(
            "Browser " +
              width +
              "px: initial listing, retained facility, valid HR panel and no overflow.",
          );
        }
      } finally {
        await browser.close();
      }
    }

    const count = 120;
    const actors: Array<{ id: string; cookie: string; workerId: string }> = [];
    const siteId = site.id;
    const parent = assignment.parent;
    assert.ok(parent && assignment.dept);
    for (let i = 0; i < count; i++) {
      // Bulk fixture records are synthetic and intentionally setup-only, not HTTP load.
      // The single real application above ran every protected role transition.
      const { rows } = await db.query(
        `with a as (insert into accounts(login,secret) values($1,'fixture-no-login') returning id),
        m as (insert into members(site,account,role,name) select $2,id,'worker','Synthetic worker' from a returning id)
        select id from m`,
        ["fixture." + i, siteId],
      );
      const workerId = rows[0].id;
      const sessionRaw = randomBytes(32).toString("hex");
      await db.query(
        "insert into sessions(token,member,expires) values($1,$2,now()+interval '2 hours')",
        [digest(sessionRaw), workerId],
      );
      await db.query(
        `insert into records(site,kind,state,worker,parent,dept,data)
       values($1,'profile','approved',$2,null,null,'{"checks":true}'),
        ($1,'document','approved',$2,null,null,$4::jsonb),
        ($1,'assignment','active',$2,$3,$5,$6::jsonb)`,
        [
          siteId,
          workerId,
          parent,
          { title: "Fixture", until: now + 1500 * minute },
          assignment.dept,
          { ...assignment.data, seat: 100 + i },
        ],
      );
      const match = await db.query(
        "select id from records where site=$1 and worker=$2 and kind='assignment'",
        [siteId, workerId],
      );
      actors.push({
        id: match.rows[0].id as string,
        cookie: "ev=" + sessionRaw,
        workerId,
      });
    }
    const qr = await gate.req("kiosk");
    await worker.act("scan", actors[0].id, { code: qr.code, dir: "in" }, 404);
    await gate.act("scan", assignment.id, { code: qr.code, dir: "in" }, 403);
    await worker.act("scan", assignment.id, { code: qr.code, dir: "out" }, 409);
    now += minute; // server-issued QR expired while assignment window remains open
    await worker.act("scan", assignment.id, { code: qr.code, dir: "in" }, 409);
    const first = await gate.req("kiosk");

    async function wave(dir: "in" | "out", code: string) {
      const start = performance.now();
      const latencies: number[] = [];
      const submissions = actors.flatMap((actor) => [actor, actor]);
      const responses = await Promise.all(
        submissions.map(async (actor) => {
          const thisStart = performance.now();
          const HTTP = await raw("qr", actor.cookie, {
            action: "scan",
            dir,
            code,
            id: actor.id,
          });
          latencies.push(performance.now() - thisStart);
          const data = await HTTP.json();
          assert.equal(HTTP.status, 200, dir + " " + data.error);
          return data.id as string;
        }),
      );
      for (let i = 0; i < count * 2; i += 2)
        assert.equal(
          responses[i],
          responses[i + 1],
          "replay must return original event",
        );
      assert.equal(new Set(responses).size, count);
      latencies.sort((a, b) => a - b);
      t.diagnostic(
        `${dir}: ${responses.length} successful HTTP submissions, ${count} events; batch ${Math.round(performance.now() - start)} ms, p50 ${Math.round(latencies[Math.floor(latencies.length * 0.5)])} ms, p95 ${Math.round(latencies[Math.floor(latencies.length * 0.95)])} ms`,
      );
    }
    await wave("in", first.code);
    await worker.act("scan", assignment.id, { code: first.code, dir: "in" });
    now += 60 * minute;
    const second = await gate.req("kiosk");
    await wave("out", second.code);
    await worker.act("scan", assignment.id, { code: second.code, dir: "out" });
    const revoked = await gate.req("kiosk");
    await gate.req("logout", {});
    await worker.act(
      "scan",
      assignment.id,
      { code: revoked.code, dir: "breakStart" },
      409,
    );
    const throttleRaw = randomBytes(32).toString("hex");
    await db.query(
      "insert into sessions(token,member,expires) values($1,$2,now()+interval '2 hours')",
      [digest(throttleRaw), actors[0].workerId],
    );
    const invalid = await Promise.all(
      Array.from({ length: 45 }, async () => {
        const response = await raw("qr", "ev=" + throttleRaw, {
          action: "scan",
          dir: "breakStart",
          id: actors[0].id,
          code: "geçersiz",
        });
        await response.arrayBuffer();
        return response.status;
      }),
    );
    assert.equal(invalid.filter((status) => status === 409).length, 40);
    assert.equal(invalid.filter((status) => status === 429).length, 5);
    // A separate valid session on the same IP still gets its original receipt.
    await worker.act("scan", assignment.id, { code: second.code, dir: "out" });
    t.diagnostic(
      "Same-IP abuse isolation: 40 invalid QR denied, 5 session-throttled; separate valid session succeeds.",
    );
    const actual = (
      await db.query(
        `select kind,state,count(*)::int as count from records
       where site=$1 and kind in ('event','sheet') group by kind,state order by kind,state`,
        [siteId],
      )
    ).rows;
    assert.deepEqual(actual, [
      { kind: "event", state: "in", count: count + 1 },
      { kind: "event", state: "out", count: count + 1 },
      { kind: "sheet", state: "review", count: count + 1 },
    ]);
  },
);
