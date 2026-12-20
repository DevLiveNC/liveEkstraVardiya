import { test, after } from "node:test";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { config } from "../server/config.ts";

const key = () => randomBytes(32).toString("hex");
const origin = "https://live-ekstra-qa1234567-devlivencs-projects.vercel.app";
const profile = {
  VERCEL: "1",
  VERCEL_ENV: "preview",
  VERCEL_URL: "live-ekstra-qa1234567-devlivencs-projects.vercel.app",
  LIVE_STAFF_MODE: "preview",
  APP_KEY: key(),
  PREVIEW_ACCESS_KEY: key(),
  DATABASE_URL:
    "postgresql://test:" +
    key() +
    "@test.invalid/livestaff_preview?sslmode=verify-full",
};
test("Vercel Preview: TLS, ayrı DB, kurulum ve sunucu anahtarlarının ayrılması", () => {
  assert.deepEqual(config(profile).db.ssl, { rejectUnauthorized: true });
  for (const patch of [
    { VERCEL_ENV: "production" },
    { VERCEL_URL: "" },
    { VERCEL_URL: "unrelated.vercel.app" },
    { VERCEL_URL: "live-ekstra.vercel.app" },
    { VERCEL_TARGET_ENV: "production" },
    { LIVE_STAFF_MODE: "local" },
    { PREVIEW_ACCESS_KEY: "" },
    { PREVIEW_ACCESS_KEY: profile.APP_KEY },
    { APP_KEY: "" },
    { DATABASE_URL: profile.DATABASE_URL.replace("test.invalid", "127.0.0.1") },
    {
      DATABASE_URL: profile.DATABASE_URL.replace(
        "livestaff_preview",
        "production",
      ),
    },
    { DATABASE_URL: profile.DATABASE_URL.replace("verify-full", "disable") },
    { DATABASE_URL: profile.DATABASE_URL + "&host=localhost" },
    { DEMO_PASSWORD: key() },
    { DIRECT_URL: profile.DATABASE_URL },
  ])
    assert.throws(() => config({ ...profile, ...patch }));
  const setup = {
    APP_KEY: key(),
    DIRECT_URL: profile.DATABASE_URL,
    DEMO_PASSWORD: key(),
    PREVIEW_SETUP_CONFIRM: "SYNTHETIC_LIVESTAFF_PREVIEW",
  };
  assert.equal(config(setup, true).db.database, "livestaff_preview");
  assert.throws(() => config({ ...setup, PREVIEW_SETUP_CONFIRM: "" }, true));
  assert.throws(() => config({ ...setup, VERCEL: "1" }, true));
  assert.throws(() =>
    config({ ...setup, DATABASE_URL: profile.DATABASE_URL }, true),
  );
});
const output = ".vercel/output/";
const routes = JSON.parse(readFileSync(output + "config.json", "utf8"))
  .routes as { src?: string; dest?: string }[];
function destination(path: string) {
  const route = routes.find((r) => r.dest && new RegExp(r.src!).test(path));
  return route ? path.replace(new RegExp(route.src!), route.dest!) : path;
}
const req = createRequire(import.meta.url);
delete process.env.DEMO_PASSWORD;
delete process.env.DIRECT_URL;
delete process.env.PREVIEW_SETUP_CONFIRM;
Object.assign(process.env, profile);
const fn = req("../" + output + "functions/ev-api.func/index.cjs");
const server = createServer(fn);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const host = "http://127.0.0.1:" + (server.address() as { port: number }).port;
after(() => server.close());
async function visit(
  path: string,
  body?: object,
  cookie = "",
  overrides: Record<string, string> = {},
  endpoint = host,
) {
  const http = await import("node:http");
  return new Promise<{ status: number; cookie: string; body: any }>(
    (resolve, reject) => {
      const request = http.request(
        endpoint + destination(path),
        {
          method: body ? "POST" : "GET",
          headers: {
            host: profile.VERCEL_URL,
            origin,
            "x-forwarded-proto": "https",
            "content-type": "application/json",
            "x-pilot": "1",
            cookie,
            ...overrides,
          },
        },
        (res) => {
          let value = "";
          res.on("data", (d) => (value += d));
          res.on("end", () => {
            try {
              resolve({
                status: res.statusCode!,
                cookie: res.headers["set-cookie"]?.[0] ?? "",
                body: JSON.parse(value),
              });
            } catch (e) {
              reject(e);
            }
          });
        },
      );
      request.on("error", reject);
      request.end(body ? JSON.stringify(body) : undefined);
    },
  );
}
test("Derleme: statik dosyalar, ilan derin bağlantısı, uygulama ve API ayrımı", () => {
  assert.equal(destination("/"), "/concorde-demo/index.html");
  assert.equal(destination("/pilot"), "/index.html");
  assert.equal(
    destination("/concorde-demo/aday/"),
    "/concorde-demo/index.html",
  );
  assert.equal(
    destination("/concorde-demo/yonetim/"),
    "/concorde-demo/index.html",
  );
  assert.equal(
    destination("/concorde-demo-api/action"),
    "/concorde-demo-api?__concorde_op=action",
  );
  assert.equal(destination("/ilan/kiyi/abc"), "/index.html");
  assert.equal(
    destination("/api/portal/kiyi"),
    "/ev-api?__ev_path=portal/kiyi",
  );
  assert.equal(destination("/assets/demo.js"), "/assets/demo.js");
  assert.match(
    readFileSync(output + "static/index.html", "utf8"),
    /assets\/index-/,
  );
  assert.equal(
    JSON.parse(
      readFileSync(output + "functions/ev-api.func/.vc-config.json", "utf8"),
    ).launcherType,
    "Nodejs",
  );
});
test("Tek Node işlevi: varsayılan kapalı, kilit, aynı kaynak, güvenli çerez ve hassas alan sınırı", async () => {
  delete process.env.DEMO_PASSWORD;
  delete process.env.DIRECT_URL;
  delete process.env.PREVIEW_SETUP_CONFIRM;
  Object.assign(process.env, profile, { VERCEL_ENV: "production" });
  assert.equal((await visit("/api/access")).status, 503);
  Object.assign(process.env, profile);
  const a = await visit("/api/access");
  assert.deepEqual(a.body, { preview: true, unlocked: false });
  for (const path of [
    "/api/health",
    "/api/view",
    "/api/portal/kiyi",
    "/api/kiosk",
  ])
    assert.equal((await visit(path)).status, 403);
  assert.equal((await visit("/api/unlock", { key: key() })).status, 403);
  assert.equal(
    (
      await visit("/api/unlock", { key: profile.PREVIEW_ACCESS_KEY }, "", {
        origin: "https://example.invalid",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await visit("/api/unlock", { key: profile.PREVIEW_ACCESS_KEY }, "", {
        "x-forwarded-proto": "http",
      })
    ).status,
    403,
  );
  const ok = await visit("/api/unlock", { key: profile.PREVIEW_ACCESS_KEY });
  assert.equal(ok.status, 200);
  for (const label of [
    "__Host-ev-access=",
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
    "Path=/",
  ])
    assert.ok(ok.cookie.includes(label));
  const cookie = ok.cookie.split(";")[0];
  assert.equal(
    (await visit("/api/access", undefined, cookie)).body.unlocked,
    true,
  );
  assert.equal(
    (await visit("/api/access", undefined, cookie + "0")).body.unlocked,
    false,
  );
  for (const action of [
    "profile",
    "privacy",
    "anonymize",
    "document",
    " document ",
    "link",
    "account",
    "join",
    "member",
    "openSite",
  ])
    assert.equal((await visit("/api/act", { action }, cookie)).status, 403);
  assert.equal(
    (await visit("/api/login", { register: true }, cookie)).status,
    403,
  );
});

test("Production: yalnız bu dağıtım ve doğrulanmış ana alan adı; ortamlar, veritabanları, erişim çerezleri ayrı", async () => {
  const production = {
    ...profile,
    VERCEL_ENV: "production",
    LIVE_STAFF_MODE: "production",
    APP_KEY: key(),
    PREVIEW_ACCESS_KEY: key(),
    DATABASE_URL: profile.DATABASE_URL.replace(
      "livestaff_preview",
      "livestaff_production",
    ),
  };
  const alias = {
    host: "live-ekstra.vercel.app",
    origin: "https://live-ekstra.vercel.app",
  };
  assert.deepEqual(config(production).preview?.origins, [origin, alias.origin]);
  assert.equal(config(production).db.database, "livestaff_production");
  assert.throws(() =>
    config({ ...production, DATABASE_URL: profile.DATABASE_URL }),
  );
  assert.throws(() =>
    config({ ...profile, DATABASE_URL: production.DATABASE_URL }),
  );
  const setup = {
    APP_KEY: production.APP_KEY,
    DIRECT_URL: production.DATABASE_URL,
    DEMO_PASSWORD: key(),
    PREVIEW_SETUP_CONFIRM: "SYNTHETIC_LIVESTAFF_PRODUCTION",
  };
  assert.equal(config(setup, true).db.database, "livestaff_production");
  assert.throws(() =>
    config({ ...setup, DIRECT_URL: profile.DATABASE_URL }, true),
  );
  assert.throws(() =>
    config(
      {
        ...setup,
        DIRECT_URL: production.DATABASE_URL.replace(
          "test.invalid",
          "test-pooler.invalid",
        ),
      },
      true,
    ),
  );
  assert.equal((await visit("/api/access", undefined, "", alias)).status, 403);
  const previewCookie = (
    await visit("/api/unlock", { key: profile.PREVIEW_ACCESS_KEY })
  ).cookie.split(";")[0];
  Object.assign(process.env, production);
  const location = req.resolve(
    "../" + output + "functions/ev-api.func/index.cjs",
  );
  delete req.cache[location];
  const prodServer = createServer(req(location));
  prodServer.listen(0, "127.0.0.1");
  await once(prodServer, "listening");
  const endpoint =
    "http://127.0.0.1:" + (prodServer.address() as { port: number }).port;
  try {
    const post = (headers: Record<string, string>) =>
      visit(
        "/api/unlock",
        { key: production.PREVIEW_ACCESS_KEY },
        "",
        headers,
        endpoint,
      );
    assert.equal(
      (await visit("/api/access", undefined, previewCookie, {}, endpoint)).body
        .unlocked,
      false,
    );
    assert.equal(
      (await visit("/api/health", undefined, "", alias, endpoint)).status,
      403,
    );
    assert.equal((await post({ ...alias, origin })).status, 403);
    assert.equal(
      (
        await post({
          host: "live-ekstra-another01-devlivencs-projects.vercel.app",
          origin:
            "https://live-ekstra-another01-devlivencs-projects.vercel.app",
        })
      ).status,
      403,
    );
    assert.equal((await post({})).status, 200);
    const grant = await post(alias);
    assert.equal(grant.status, 200);
    const cookie = grant.cookie.split(";")[0];
    assert.equal(
      (await visit("/api/access", undefined, cookie, alias, endpoint)).body
        .unlocked,
      true,
    );
    assert.equal(
      (await visit("/api/access", undefined, cookie, {}, endpoint)).body
        .unlocked,
      false,
    );
  } finally {
    prodServer.close();
    Object.assign(process.env, profile);
  }
});
