import assert from "node:assert/strict";
import { randomBytes, createHmac } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { test } from "node:test";
import pg from "pg";
import { chromium, type Page } from "playwright";
import { closeConcordeFieldTestPool } from "../server/concorde-field.ts";

const env = process.env;
assert.equal(env.CONCORDE_FIELD_TEST, "1");
const url = new URL(env.CONCORDE_FIELD_DATABASE_URL!);
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
assert.equal(url.pathname, "/livestaff_concorde_field");
assert.equal(env.CONCORDE_FIELD_MODE, "1");
assert.equal(env.DATABASE_URL, undefined);
assert.equal(env.APP_KEY, undefined);
assert.equal(env.CONCORDE_DEMO_SECRET, undefined);
const p = new pg.Pool({ connectionString: url.href });
const build = ".vercel/output/";
const require = createRequire(import.meta.url);
const bundle = require(
  "../" + build + "functions/concorde-demo-api.func/index.cjs",
);
const cfg = JSON.parse(await readFile(build + "config.json", "utf8"))
  .routes as {
  src?: string;
  dest?: string;
  headers?: Record<string, string>;
}[];
const resolve = (path: string) => {
  const route = cfg.find(
    (o) => o.src && o.dest && new RegExp(o.src).test(path),
  );
  return route ? path.replace(new RegExp(route.src!), route.dest!) : path;
};
const types: Record<string, string> = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "application/javascript; charset=utf-8",
  svg: "image/svg+xml",
};
const common =
  cfg.find((x) => x.headers?.["Content-Security-Policy"])?.headers ?? {};
const server = createServer(async (req, res) => {
  for (const [k, v] of Object.entries(common)) res.setHeader(k, v);
  const target = resolve(
    new URL(req.url ?? "/", "http://local.invalid").pathname,
  );
  if (target.startsWith("/concorde-demo-api?")) {
    req.url = target;
    await bundle(req, res);
    return;
  }
  try {
    const body = await readFile(build + "static" + target);
    res.setHeader(
      "Content-Type",
      types[target.split(".").at(-1) ?? ""] ?? "application/octet-stream",
    );
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const host = "http://127.0.0.1:" + (server.address() as { port: number }).port;

type Body = Record<string, unknown>;
function raw(path: string, cookie = "", payload?: Body, origin = host) {
  return fetch(host + "/concorde-demo-api/" + path, {
    method: payload ? "POST" : "GET",
    body: payload ? JSON.stringify(payload) : undefined,
    headers: {
      cookie,
      origin,
      "content-type": "application/json",
      "x-livestaff-demo": "1",
    },
  });
}
function client() {
  let cookie = "";
  return {
    cookie: () => cookie,
    async action(payload: Body, status = 200) {
      const r = await raw("action", cookie, payload);
      const next = r.headers.get("set-cookie");
      if (next) cookie = next.split(";")[0];
      const body = await r.json();
      assert.equal(r.status, status, payload.action + ": " + body.message);
      return body;
    },
  };
}
const close = async () => {
  await new Promise<void>((ready, reject) =>
    server.close((err) => (err ? reject(err) : ready())),
  );
  await p.end();
  await closeConcordeFieldTestPool();
};
const actionCode = (token: string) =>
  createHmac("sha256", Buffer.from(env.CONCORDE_FIELD_SECRET!, "hex"))
    .update("session:" + token)
    .digest("base64url");
const profile = {
  department: "etkinlik",
  experience: "bir-sezon",
  availability: "aksam",
};

test(
  "prepared field deployment: isolated browser roles, two stations and 120 workers",
  { timeout: 95000 },
  async (t) => {
    t.after(close);
    await p.query(await readFile("db/concorde-field.sql", "utf8"));
    const home = await fetch(host);
    assert.equal(home.status, 200);
    assert.ok((await home.text()).includes("Concorde Bafra"));
    assert.equal(
      (await fetch(host + "/concorde-demo/field-camera.js")).status,
      200,
    );
    const guest = await raw("state");
    const guestData = await guest.json();
    assert.equal(guest.status, 200);
    assert.equal(guestData.field, true);
    assert.equal(guestData.actor, null);
    assert.equal(guestData.jobs.length, 2);
    assert.equal(guest.headers.get("cache-control"), "private, no-store");
    assert.equal(
      (await raw("action", "", { action: "register", name: "no real PII" }))
        .status,
      400,
    );
    assert.equal(
      (
        await raw(
          "action",
          "",
          { action: "register" },
          "https://outside.invalid",
        )
      ).status,
      403,
    );
    const fake = client();
    await fake.action(
      { action: "managerLogin", login: "demo.hr", code: "ORNEK-IK" },
      401,
    );
    await fake.action({ action: "publish", role: 0, slot: 0, seats: 4 }, 403);

    if (env.CHROMIUM_PATH) {
      const browser = await chromium.launch({
        executablePath: env.CHROMIUM_PATH,
        args: ["--no-sandbox"],
      });
      try {
        const contexts = await Promise.all(
          [390, 1280, 768, 768].map((width) =>
            browser.newContext({
              viewport: { width, height: 900 },
              serviceWorkers: "block",
            }),
          ),
        );
        const [candidate, hr, g1, g2] = await Promise.all(
          contexts.map((c) => c.newPage()),
        );
        const errors: string[] = [];
        for (const page of [candidate, hr, g1, g2])
          page.on("pageerror", (error) => errors.push(error.message));
        const manage = async (page: Page, login: string) => {
          await page.goto(host + "/concorde-demo/yonetim/");
          await page.getByLabel("Saha kullanıcı adı").fill(login);
          await page
            .getByLabel("Saha test kodu")
            .fill(env.CONCORDE_FIELD_STAFF_KEY!);
          await page
            .getByRole("button", { name: "Tesis hesabına giriş yap" })
            .click();
          await page
            .getByRole("heading", {
              name: login === "saha.hr" ? "Genel bakış" : "Vardiya ve yoklama",
              exact: true,
            })
            .waitFor();
        };
        await manage(hr, "saha.hr");
        await Promise.all([manage(g1, "saha.kapi1"), manage(g2, "saha.kapi2")]);
        await hr
          .getByRole("button", { name: "İlan yönetimi", exact: true })
          .click();
        await hr.getByLabel("Görev").selectOption("3");
        await hr.getByLabel("Kontenjan").selectOption("24");
        await hr
          .getByRole("button", { name: "İlanı demo içinde yayımla" })
          .click();
        await hr
          .getByRole("heading", { name: "Etkinlik kurulum görevlisi" })
          .waitFor();
        await candidate.goto(host);
        const card = (page: Page) =>
          page
            .getByRole("article")
            .filter({
              has: page.getByRole("heading", {
                name: "Etkinlik kurulum görevlisi",
              }),
            });
        await card(candidate)
          .getByRole("link", { name: "İlanı incele ve başvur" })
          .click();
        await candidate
          .getByRole("button", { name: "Örnek aday hesabı oluştur" })
          .click();
        const issued = (
          await candidate.getByRole("complementary").innerText()
        ).match(/(aday-[a-f0-9]{12}).*?(TEST-[a-zA-Z0-9_-]{16})/s);
        assert.ok(issued);
        await candidate
          .getByLabel("Örnek departman tercihi")
          .selectOption(profile.department);
        await candidate
          .getByLabel("Temsili deneyim")
          .selectOption(profile.experience);
        await candidate
          .getByLabel("Örnek vardiya uygunluğu")
          .selectOption(profile.availability);
        await candidate
          .getByRole("button", { name: "Örnek profili kaydet" })
          .click();
        await candidate
          .getByText("Örnek profil hazır", { exact: true })
          .waitFor();
        await card(candidate)
          .getByRole("button", { name: "Başvur", exact: true })
          .click();
        await card(candidate)
          .getByText("Yeni başvuru", { exact: true })
          .waitFor();
        await hr
          .getByRole("button", { name: "Başvurular", exact: true })
          .click();
        await hr
          .getByRole("button", { name: "Durumu yenile", exact: true })
          .click();
        await card(hr)
          .getByText("Örnek profil: Etkinlik ekibi · Bir sezon · Akşam")
          .waitFor();
        await card(hr)
          .getByRole("button", { name: "Başvuruyu incele" })
          .click();
        await card(hr).getByRole("button", { name: "Teklif gönder" }).click();
        await card(hr)
          .getByText("Teklif gönderildi", { exact: true })
          .waitFor();
        await candidate
          .getByRole("button", { name: "Durumu yenile", exact: true })
          .click();
        await card(candidate)
          .getByRole("button", { name: "Teklifi kabul et" })
          .click();
        await card(candidate)
          .getByText("Teklif kabul edildi", { exact: true })
          .waitFor();
        // The same candidate can sign in afresh on a different device/context.
        const extra = await browser.newContext({
          viewport: { width: 390, height: 900 },
          serviceWorkers: "block",
        });
        const other = await extra.newPage();
        await other.goto(host + "/concorde-demo/aday/");
        await other.getByLabel("Örnek kullanıcı adı").fill(issued[1]);
        await other.getByLabel("Örnek aday kodu").fill(issued[2]);
        await other.getByRole("button", { name: "Aday girişi yap" }).click();
        await card(other)
          .getByText("Teklif kabul edildi", { exact: true })
          .waitFor();
        for (const [gate, station, action, label] of [
          [g1, 1, "Girişi kaydet", "Giriş kaydedildi"],
          [g2, 2, "Çıkışı kaydet", "Çıkış kaydedildi"],
        ] as const) {
          await gate
            .getByRole("button", { name: "İstasyon QR kodunu oluştur" })
            .click();
          const image = gate.getByRole("img", {
            name: `İstasyon ${station} için saha QR kodu`,
          });
          await image.waitFor();
          assert.equal(
            await image.evaluate((x) => (x as HTMLImageElement).naturalWidth),
            260,
          );
          const code = await gate.locator("code").innerText();
          await card(other).getByLabel("Kapı test kodu").fill(code);
          await card(other).getByRole("button", { name: action }).click();
          await card(other).getByText(label, { exact: true }).waitFor();
        }
        await hr.getByRole("button", { name: "Örnek bordro" }).click();
        await hr
          .getByRole("button", { name: "Durumu yenile", exact: true })
          .click();
        await card(hr)
          .getByText(/Giriş istasyonu: 1 · Çıkış istasyonu: 2/)
          .waitFor();
        await card(hr)
          .getByRole("button", { name: "Örnek bordroyu hesapla" })
          .click();
        await card(hr)
          .getByText(/Transfer yapılmadı/)
          .waitFor();
        for (const page of [candidate, hr, g1, g2, other])
          assert.equal(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            true,
          );
        assert.deepEqual(errors, []);
        t.diagnostic(
          "Cross-device simulation: five independent Chromium contexts shared the same application, 390/768/1280px; station 1 in, station 2 out, synthetic payroll.",
        );
      } finally {
        await browser.close();
      }
    }

    const gate1 = client(),
      gate2 = client(),
      hr = client();
    const key = env.CONCORDE_FIELD_STAFF_KEY!;
    await hr.action({ action: "managerLogin", login: "saha.hr", code: key });
    await gate1.action({
      action: "managerLogin",
      login: "saha.kapi1",
      code: key,
    });
    await gate2.action({
      action: "managerLogin",
      login: "saha.kapi2",
      code: key,
    });
    await gate1.action({ action: "issue", station: 2 }, 403);
    const load = (
      await hr.action({ action: "publish", role: 0, slot: 2, seats: 120 })
    ).receipt.id as number;
    const fixture = Array.from({ length: 120 }, (_, i) => ({
      candidate: randomBytes(6).toString("hex"),
      raw: randomBytes(32).toString("hex"),
      station: i % 2,
    }));
    for (const f of fixture) {
      const id = (
        await p.query(
          "insert into concorde_field.candidates(login,proof,department,experience,availability) values($1,'synthetic-fixture','banket','bir-sezon','aksam') returning id",
          ["aday-" + f.candidate],
        )
      ).rows[0].id;
      await p.query(
        "insert into concorde_field.sessions(token_hash,actor,candidate,expires) values($1,'candidate',$2,now()+interval '1 hour')",
        [actionCode(f.raw), id],
      );
      await p.query(
        "insert into concorde_field.applications(job,candidate,phase) values($1,$2,4)",
        [load, id],
      );
    }
    async function wave(direction: "in" | "out") {
      const one = (await gate1.action({ action: "issue", station: 1 })).receipt
        .code;
      const two = (await gate2.action({ action: "issue", station: 2 })).receipt
        .code;
      const start = performance.now();
      const latencies: number[] = [];
      const replies = await Promise.all(
        fixture
          .flatMap((f) => [f, f])
          .map(async (f) => {
            const at = performance.now();
            const r = await raw("action", "concorde_field_v1=" + f.raw, {
              action: direction,
              id: load,
              code: f.station ? two : one,
            });
            const data = await r.json();
            latencies.push(performance.now() - at);
            assert.equal(r.status, 200, data.message);
            assert.equal(data.receipt.station, f.station + 1);
            return data.receipt;
          }),
      );
      for (let i = 0; i < replies.length; i += 2) {
        assert.equal(replies[i].application, replies[i + 1].application);
        assert.equal(
          Number(replies[i].duplicate) + Number(replies[i + 1].duplicate),
          1,
        );
      }
      assert.equal(new Set(replies.map((r) => r.application)).size, 120);
      latencies.sort((a, b) => a - b);
      t.diagnostic(
        `${direction}: ${replies.length}/${replies.length} HTTP accepted, 120 unique mutations, ${Math.round(performance.now() - start)} ms batch, p95 ${Math.round(latencies[Math.floor(latencies.length * 0.95)])} ms`,
      );
    }
    await wave("in");
    await wave("out");
    const totals = (
      await p.query(
        "select phase,in_station,out_station,count(*)::int as n from concorde_field.applications where job=$1 group by phase,in_station,out_station order by in_station",
        [load],
      )
    ).rows;
    assert.deepEqual(totals, [
      { phase: 6, in_station: 1, out_station: 1, n: 60 },
      { phase: 6, in_station: 2, out_station: 2, n: 60 },
    ]);
    await gate1.action({ action: "logout" });
    await gate1.action({ action: "issue", station: 1 }, 403);
  },
);
