/* global document, innerWidth */
import assert from "node:assert/strict";
import { once } from "node:events";
import process from "node:process";
import console from "node:console";
import { URL } from "node:url";
import { randomBytes, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const fetch = globalThis.fetch;
const from = createRequire(import.meta.url);
const build = ".vercel/output/";
const declared = JSON.parse(
  await readFile(build + "config.json", "utf8"),
).routes;
function destination(path) {
  const route = declared.find((r) => r.dest && new RegExp(r.src).test(path));
  return route ? path.replace(new RegExp(route.src), route.dest) : path;
}
assert.equal(destination("/"), "/concorde-demo/index.html");
assert.equal(destination("/pilot"), "/index.html");
assert.equal(destination("/giris"), "/index.html");
assert.equal(destination("/concorde-demo/aday/"), "/concorde-demo/index.html");
assert.equal(
  destination("/concorde-demo/yonetim/"),
  "/concorde-demo/index.html",
);
assert.equal(destination("/api/qr"), "/ev-api?__ev_path=qr");
assert.equal(
  destination("/concorde-demo-api/state"),
  "/concorde-demo-api?__concorde_op=state",
);
const entryPath =
  process.env.DEMO_ENTRY === "/concorde-demo/" ? "/concorde-demo/" : "/";
let server;
let origin = process.env.DEMO_BASE_URL;
if (!origin) {
  process.env.CONCORDE_DEMO_SECRET = randomBytes(32).toString("hex");
  const demo = from(
    "../" + build + "functions/concorde-demo-api.func/index.cjs",
  );
  const headers = declared.find(
    (r) => r.headers?.["Content-Security-Policy"],
  ).headers;
  const mime = {
    html: "text/html; charset=utf-8",
    css: "text/css; charset=utf-8",
    js: "application/javascript; charset=utf-8",
    svg: "image/svg+xml",
    webp: "image/webp",
    woff2: "font/woff2",
  };
  server = createServer(async (req, res) => {
    for (const [key, value] of Object.entries(headers))
      res.setHeader(key, value);
    const file = destination(new URL(req.url, "http://local.invalid").pathname);
    if (file.startsWith("/concorde-demo-api?")) {
      req.url = file;
      await demo(req, res);
      return;
    }
    try {
      const bytes = await readFile(build + "static" + file);
      res.setHeader(
        "Content-Type",
        mime[file.split(".").pop()] ?? "application/octet-stream",
      );
      res.end(bytes);
    } catch {
      res.statusCode = 404;
      res.end();
    }
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = "http://127.0.0.1:" + server.address().port;
}
const post = (body, cookie = "", requestOrigin = origin) =>
  fetch(origin + "/concorde-demo-api/action", {
    method: "POST",
    headers: {
      origin: requestOrigin,
      cookie,
      "content-type": "application/json",
      "x-livestaff-demo": "1",
    },
    body: JSON.stringify(body),
  });
try {
  if (server) {
    const key = process.env.CONCORDE_DEMO_SECRET;
    delete process.env.CONCORDE_DEMO_SECRET;
    process.env.APP_KEY = randomBytes(32).toString("hex");
    assert.equal(
      (await fetch(origin + "/concorde-demo-api/state")).status,
      503,
    );
    process.env.CONCORDE_DEMO_SECRET = key;
    delete process.env.APP_KEY;
  }
  const open = await fetch(origin + "/concorde-demo-api/state");
  assert.equal(open.status, 200);
  assert.equal(open.headers.get("set-cookie"), null);
  assert.equal((await open.json()).actor, null);
  assert.equal(
    (await post({ action: "apply", id: 1, sequence: 0 })).status,
    403,
  );
  assert.equal(
    (await post({ action: "publish", role: 0, slot: 0, seats: 4, sequence: 0 }))
      .status,
    403,
  );
  assert.equal(
    (await post({ action: "register", name: "Blocked input", sequence: 0 }))
      .status,
    400,
  );
  assert.equal(
    (
      await post(
        { action: "register", sequence: 0 },
        "",
        "https://invalid.example",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await post({
        action: "managerLogin",
        login: "demo.hr",
        code: "WRONG-IK",
        sequence: 0,
      })
    ).status,
    401,
  );
  const a = await post({ action: "register", sequence: 0 });
  assert.equal(a.status, 200);
  const header = a.headers.get("set-cookie");
  assert.ok(
    header.includes("HttpOnly") &&
      header.includes("SameSite=Strict") &&
      header.includes("Path=/concorde-demo-api"),
  );
  if (origin.startsWith("https:")) assert.ok(header.includes("Secure"));
  const cookie = header.split(";")[0];
  const tampered =
    cookie.slice(0, 30) + (cookie[30] === "A" ? "B" : "A") + cookie.slice(31);
  assert.equal(
    (
      await (
        await fetch(origin + "/concorde-demo-api/state", {
          headers: { cookie: tampered },
        })
      ).json()
    ).actor,
    null,
  );
  assert.equal(
    (await post({ action: "apply", id: 1, sequence: 1 }, cookie)).status,
    409,
  );
  assert.equal(
    (
      await post(
        {
          action: "managerLogin",
          login: "demo.hr",
          code: "ORNEK-IK",
          sequence: 0,
        },
        cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await post(
        { action: "profile", sequence: 1, department: "etkinlik" },
        cookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await post(
        {
          action: "profile",
          sequence: 1,
          department: "serbest metin",
          experience: "bir-sezon",
          availability: "aksam",
        },
        cookie,
      )
    ).status,
    400,
  );
  const credentials = (await a.json()).receipt;
  assert.equal(
    (
      await post({
        action: "candidateLogin",
        login: credentials.login,
        code: credentials.code,
        sequence: 0,
      })
    ).status,
    401,
  );
  console.log(
    "HTTP guard: anonymous actions, strict body, same-origin, scoped encrypted cookie, role isolation and stale sequence passed.",
  );

  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--no-sandbox"],
  });
  try {
    // Reproduce approved hero geometry with previous source and styles. The new palette must change pixels.
    if (process.env.DEMO_COMPARE_HERO) {
      const base = process.env.DEMO_COMPARE_HERO;
      const files = ["index.html","demo.js","landing-view.js","landing-process.js","demo.css","landing.css","landing-editorial.css","landing-process.css","landing-craft.css","demo-craft.css","landing-rebuild.css"];
      const prior = Object.fromEntries(files.map((file)=>[file, execFileSync("git",["show",base+":public/concorde-demo/"+file],{encoding:"utf8"})]));
      const digest = (bytes)=>createHash("sha256").update(bytes).digest("hex");
      for (const width of [320,390,768,1280,1440,1920]) {
        const snapshots = [];
        for (const old of [true,false]) {
          const comparison = await browser.newPage({ viewport:{width,height:900},reducedMotion:"reduce" });
          if (old) await comparison.route("**/*",async (route)=>{
            const pathname=new URL(route.request().url()).pathname;
            const key=pathname==="/"||pathname==="/concorde-demo/" ? "index.html" : pathname.split("/").pop();
            if (Object.hasOwn(prior,key)) return route.fulfill({status:200,body:prior[key],contentType:key==="index.html"?"text/html; charset=utf-8":key.endsWith(".css")?"text/css; charset=utf-8":"application/javascript; charset=utf-8"});
            return route.continue();
          });
          await comparison.goto(origin + entryPath);
          await comparison.getByRole("heading",{name:"Açık vardiya ilanları",exact:true}).waitFor();
          await comparison.evaluate(async ()=>{
            await document.fonts.ready;
            await Promise.all([...document.querySelectorAll(".ls-hero img")].map((image)=>image.decode()));
            globalThis.scrollTo(0,0);
          });
          const hero = comparison.locator(".ls-hero"), mast = comparison.locator(".mast");
          const geometry = await comparison.locator(".mast,.ls-hero,.ls-hero-copy,.ls-copy-plane,.ls-hero-visual,.ls-quick,.ls-facilities").evaluateAll((nodes)=>nodes.map(node=>{
            const r=node.getBoundingClientRect();return [r.x,r.y,r.width,r.height];
          }));
          snapshots.push({ geometry, hero:digest(await hero.screenshot({animations:"disabled"})),mast:digest(await mast.screenshot({animations:"disabled"})), paint:await comparison.evaluate(()=>({
            hero:globalThis.getComputedStyle(document.querySelector(".ls-copy-plane")).background,
            primary:globalThis.getComputedStyle(document.body).getPropertyValue("--brand-primary").trim().toLowerCase(),
            ambient:[globalThis.getComputedStyle(document.body).backgroundImage,globalThis.getComputedStyle(document.body,"::before").backgroundImage,globalThis.getComputedStyle(document.documentElement).backgroundImage].join(" ")
          })) });
          await comparison.close();
        }
        assert.deepEqual(snapshots[0].geometry, snapshots[1].geometry, "Approved hero/mast geometry changed at "+width+"px");
        assert.notEqual(snapshots[0].hero,snapshots[1].hero,"Hero retains old pixels at "+width+"px");
        assert.notEqual(snapshots[0].mast,snapshots[1].mast,"Mast retains old palette at "+width+"px");
        assert.notEqual(snapshots[0].paint.hero,snapshots[1].paint.hero,"Hero paint did not change");
        assert.equal(snapshots[1].paint.primary,"#163c3a");
        assert.match(snapshots[1].paint.ambient,/gradient/);
        console.log("Approved hero/mast geometry preserved; unified evergreen theme and ambient paint verified:",width,"px.");
      }
    }
    const staticPage = await browser.newPage({ javaScriptEnabled: false });
    await staticPage.goto(origin + entryPath);
    await staticPage
      .getByRole("heading", { name: /Otel vardiyaları/ })
      .waitFor();
    assert.equal(
      await staticPage
        .getByRole("link", { name: "İlanlara göz at" })
        .getAttribute("href"),
      "#ilanlar",
    );
    await staticPage.close();
    const failurePage = await browser.newPage({ viewport:{width:390,height:900}, reducedMotion:"reduce" });
    let unblock;
    let notifyRequest;
    const requestStarted = new Promise(resolve=>{notifyRequest=resolve;});
    let attempt = 0;
    await failurePage.route("**/concorde-demo-api/state",async route=>{
      attempt++;
      if (attempt === 1) {
        await new Promise(resolve=>{unblock=resolve;notifyRequest();});
        return route.fulfill({status:503,body:'{"error":"unavailable"}',contentType:"application/json"});
      }
      return route.continue();
    });
    await failurePage.goto(origin + entryPath);
    await failurePage.getByRole("heading",{name:"İlanlar hazırlanıyor…"}).waitFor();
    assert.equal(await failurePage.locator("[data-quick-shifts]").isVisible(),false);
    await requestStarted;
    unblock();
    await failurePage.getByRole("heading",{name:"Demo yüklenemedi"}).waitFor();
    await failurePage.getByRole("button",{name:"Yeniden dene"}).click();
    await failurePage.getByRole("heading",{name:"Açık vardiya ilanları"}).waitFor();
    assert.equal(attempt,2);
    assert.equal(await failurePage.locator("[data-quick-shifts]").isVisible(),true);
    await failurePage.close();
    console.log("Landing loading, service error and retry passed.");
    for (const width of (process.env.DEMO_WIDTHS ?? "320,1280")
      .split(",")
      .map(Number)) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        serviceWorkers: "block",
        reducedMotion: width === 320 ? "reduce" : "no-preference",
      });
      await page.addInitScript(() => {
        globalThis.__landingFrames = [];
        const started = globalThis.performance.now();
        const sample = () => {
          const hero = document.querySelector(".ls-hero");
          const picture = hero?.querySelector(".ls-hero-visual");
          if (hero?.dataset.motion === "playing" && picture) {
            const transform = globalThis.getComputedStyle(picture).transform;
            if (transform !== "none")
              globalThis.__landingFrames.push(transform);
          }
          if (globalThis.performance.now() - started < 2500)
            globalThis.requestAnimationFrame(sample);
        };
        globalThis.requestAnimationFrame(sample);
      });
      const observer = [];
      const motionRequests = [];
      page.on("pageerror", (error) => observer.push(error.message));
      page.on("request", (r) => {
        const target = new URL(r.url());
        if (target.pathname.endsWith("/landing-motion.js"))
          motionRequests.push(target.pathname);
        if (target.origin !== origin || target.pathname.startsWith("/api/"))
          observer.push(r.url());
      });
      const heading = (name) =>
        page.getByRole("heading", { name, exact: true });
      const link = (name) =>
        page.getByRole("link", { name, exact: true }).first();
      const btn = (name) =>
        page.getByRole("button", { name, exact: true }).first();
      const card = page
        .getByRole("article")
        .filter({ has: heading("Etkinlik kurulum görevlisi") });
      const themeCheck = async () => {
        const theme = await page.evaluate(()=>({
          primary:globalThis.getComputedStyle(document.body).getPropertyValue("--brand-primary").trim().toLowerCase(),
          ambient:[globalThis.getComputedStyle(document.body).backgroundImage,globalThis.getComputedStyle(document.body,"::before").backgroundImage,globalThis.getComputedStyle(document.documentElement).backgroundImage].join(" ")
        }));
        assert.equal(theme.primary,"#163c3a");
        assert.match(theme.ambient,/gradient/);
      };
      const checks = async () =>
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        );
      const start = await page.goto(origin + entryPath);
      assert.equal(start.status(), 200);
      await heading("Açık vardiya ilanları").waitFor();
      await themeCheck();
      await heading("Banket servis görevlisi").waitFor();
      await page.locator("#landing-title").waitFor();
      assert.equal(await page.locator(".ls-hero .ls-facilities").count(), 1);
      const surfaces = page.locator(
        ".ls-copy-plane, .ls-hero-visual, .ls-facilities",
      );
      assert.equal(await surfaces.count(), 3);
      assert.match(
        await page.locator("#landing-title").innerText(),
        /Otel vardiyaları/,
      );
      const artwork = page.getByRole("img", {
        name: /Bafra kıyısından esinlenen/,
      });
      await artwork.waitFor();
      assert.equal(await artwork.evaluate((img) => img.naturalWidth), 1400);
      assert.equal(await page.getByLabel("Önizleme anahtarı").count(), 0);
      const marks = page.locator(".ls-facilities img");
      assert.equal(await marks.count(), 5);
      await marks.last().scrollIntoViewIfNeeded();
      for (const mark of await marks.all()) {
        await mark.evaluate((img) => img.decode());
        assert.ok(await mark.evaluate((img) => img.naturalWidth > 0));
      }
      await page.evaluate(() => globalThis.scrollTo(0, 0));
      if (width !== 320) {
        const response = await page.request.get(
          origin + "/concorde-demo/landing-motion.js",
        );
        assert.ok(response.ok());
        assert.match(response.headers()["content-type"], /javascript/);
        assert.ok((await response.body()).length < 100_000);
        await page.waitForFunction(() =>
          document.getAnimations().every((a) => a.playState !== "running"),
        );
        await page.locator('.ls-hero[data-motion="played"]').waitFor();
        assert.ok(
          await page.evaluate(
            () => new Set(globalThis.__landingFrames).size >= 2,
          ),
        );
        assert.equal(motionRequests.length, 1);
      } else {
        assert.equal(
          await page.evaluate(() => globalThis.__landingFrames.length),
          0,
        );
        assert.equal(motionRequests.length, 0);
        assert.equal(
          await page.locator(".ls-hero").getAttribute("data-motion"),
          null,
        );
      }
      await checks();
      const categories = page.locator(".ls-rebuild-category");
      assert.equal(await categories.count(), 4);
      for (const img of await categories.locator("img").all()) {
        await img.evaluate((el)=>el.decode());
        assert.ok(await img.evaluate((el)=>el.naturalWidth===600));
      }
      // Capture after decoding every lazy visual, irrespective of viewport scroll.
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.querySelectorAll(".ls-rebuild img")].map(image => image.decode()));
        globalThis.scrollTo(0,0);
      });
      if (process.env.DEMO_SCREENSHOTS) {
        await mkdir(process.env.DEMO_SCREENSHOTS, { recursive: true });
        await page.screenshot({
          path:
            process.env.DEMO_SCREENSHOTS +
            "/livestaff-landing-" +
            width +
            ".png",
          fullPage: true,
        });
      }
      const search = page.getByRole("search", { name: "Örnek vardiyada ara" });
      await search
        .getByRole("searchbox", { name: "Görev veya konum" })
        .fill("MUTFAK");
      await search.getByRole("button", { name: "Sonuçları getir" }).click();
      await heading("Mutfak destek görevlisi").waitFor();
      assert.equal(await heading("Banket servis görevlisi").count(), 0);
      await page
        .getByRole("group", { name: "Vardiya alanı" })
        .getByRole("button", { name: /Etkinlik ekibi/ })
        .click();
      await page
        .getByText("Eşleşen örnek ilan yok.", { exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole("group", { name: "Vardiya alanı" })
          .getByRole("button", { name: /Etkinlik ekibi/ })
          .getAttribute("aria-pressed"),
        "true",
      );
      await btn("Filtreleri temizle").click();
      await heading("Banket servis görevlisi").waitFor();
      await heading("Mutfak destek görevlisi").waitFor();
      await categories.nth(1).click();
      await heading("Mutfak destek görevlisi").waitFor();
      assert.equal(await heading("Banket servis görevlisi").count(),0);
      assert.equal(await heading("Açık vardiya ilanları").evaluate((el)=>el===document.activeElement),true);
      await btn("Filtreleri temizle").click();
      const sorted = page.getByRole("search",{name:"Örnek vardiyada ara"});
      await sorted.getByLabel("Sırala").selectOption("pay");
      await sorted.getByRole("button",{name:"Sonuçları getir"}).click();
      assert.equal(await page.locator(".ls-rebuild-job h3").first().innerText(),"Mutfak destek görevlisi");
      const details=page.locator(".ls-rebuild-job details").first();
      await details.locator("summary").click();
      assert.equal(await details.getAttribute("open"),"");
      await btn("Filtreleri temizle").click();
      const emptyShift = page.getByRole("search",{name:"Örnek vardiyada ara"});
      await emptyShift.getByLabel("Vardiya").selectOption("2");
      await emptyShift.getByRole("button",{name:"Sonuçları getir"}).click();
      await page.getByText("Eşleşen örnek ilan yok.",{exact:true}).waitFor();
      assert.equal(await page.getByRole("search",{name:"Örnek vardiyada ara"}).getByLabel("Vardiya",{exact:true}).inputValue(),"2");
      await btn("Tüm ilanlara dön").click();
      await heading("Banket servis görevlisi").waitFor();
      await checks();
      await btn("Tesis akışı").focus();
      await page.keyboard.press("Enter");
      assert.equal(
        await btn("Tesis akışı").evaluate(
          (el) => document.activeElement === el,
        ),
        true,
      );
      await page.getByText("İlanı aç", { exact: true }).waitFor();
      assert.match(
        await link("Tesis paneline git").getAttribute("href"),
        /yonetim/,
      );
      await page.locator('[data-flow-step="2"]').click();
      await heading("Mesai hareketlerini kontrol et").waitFor();
      assert.equal(await page.locator('[data-flow-step="2"]').evaluate(el=>el===document.activeElement),true);
      await btn("Aday akışı").click();
      await page.getByText("Vardiyayı incele", { exact: true }).waitFor();
      assert.match(
        await link("Açık ilanlara dön").getAttribute("href"),
        /#ilanlar/,
      );
      await checks();
      await link("Tesis paneli").click();
      await heading("Tesis yönetimi girişi").waitFor();
      await themeCheck();
      assert.equal(await page.locator("#landing-title").isVisible(), false);
      assert.equal(await page.locator("#demo-title").isVisible(), true);
      await btn("İK hesabını kullan").click();
      await heading("Genel bakış").waitFor();
      await themeCheck();
      await heading("Öncelikli işlemler").waitFor();
      await checks();
      await page.screenshot({
        path: "test-results/manager-overview-" + width + ".png",
        fullPage: true,
      });
      const manager = page.getByRole("navigation", { name: "İK bölümleri" });
      await manager
        .getByRole("button", { name: "Vardiyalar", exact: true })
        .click();
      await heading("Vardiyalar").waitFor();
      const managerSearch = page.getByRole("form", {
        name: "Tesis kayıtlarında ara",
      });
      await managerSearch
        .getByRole("searchbox", { name: "Görev veya konum" })
        .fill("MUTFAK");
      await managerSearch.getByRole("button", { name: "Filtrele" }).click();
      await heading("Mutfak destek görevlisi").waitFor();
      assert.equal(await heading("Banket servis görevlisi").count(), 0);
      await managerSearch.getByRole("button", { name: "Temizle" }).click();
      await heading("Banket servis görevlisi").waitFor();
      await manager
        .getByRole("button", { name: "Canlı yoklama", exact: true })
        .click();
      await heading("Canlı yoklama").waitFor();
      assert.equal(await card.count(), 0);
      await checks();
      await btn("İlan yönetimi").click();
      const publicationForm = page.locator('form[data-form="publish"]');
      await publicationForm.getByLabel("Görev").selectOption("3");
      await publicationForm.getByLabel("Kontenjan").selectOption("3");
      await btn("İlanı demo içinde yayımla").click();
      await card.waitFor();
      await link("İlanlar").click();
      await card.getByRole("link", { name: "İlanı incele" }).click();
      await heading("Aday girişi").waitFor();
      await themeCheck();
      assert.equal(await card.count(), 0);
      await page
        .locator(".candidate-intent")
        .getByText("Etkinlik kurulum görevlisi")
        .waitFor();
      assert.match(page.url(), /#ilan-\d+$/);
      await page.screenshot({
        path: "test-results/candidate-login-" + width + ".png",
        fullPage: true,
      });
      await btn("Örnek aday hesabı oluştur").click();
      await heading("Aday çalışma alanı").waitFor();
      const issued = (await page.getByRole("complementary").innerText()).match(
        /(aday-[a-f0-9]{6})\s*·\s*Kod:\s*(TEST-[a-zA-Z0-9_-]{12})/,
      );
      assert.ok(issued);
      await card.getByRole("button", { name: "Başvur" }).click();
      await page.getByText("Önce örnek aday profilini tamamlayın.").waitFor();
      assert.equal(
        await page
          .locator('form[data-form="profile"] select[required]')
          .count(),
        3,
      );
      await btn("Örnek profili tamamla").click();
      assert.equal(
        await page
          .getByLabel("Örnek departman tercihi")
          .evaluate((el) => el === document.activeElement),
        true,
      );
      await page.getByLabel("Örnek departman tercihi").selectOption("etkinlik");
      await page.getByLabel("Temsili deneyim").selectOption("bir-sezon");
      await page.getByLabel("Örnek vardiya uygunluğu").selectOption("aksam");
      await btn("Örnek profili kaydet").click();
      await page.getByText("Örnek profil hazır").waitFor();
      await btn("Seçtiğin ilana dön").click();
      assert.equal(
        await page
          .locator("#selected-listing-title")
          .evaluate((el) => el === document.activeElement),
        true,
      );
      await page.screenshot({
        path: "test-results/candidate-profile-" + width + ".png",
        fullPage: true,
      });
      await card.getByRole("button", { name: "Başvur" }).click();
      await card.getByText("Yeni başvuru").waitFor();
      await link("Tesis paneli").click();
      await btn("İK hesabını kullan").click();
      await heading("Genel bakış").waitFor();
      await btn("Başvurular").click();
      await card
        .getByText("Örnek profil: Etkinlik ekibi · Bir sezon · Akşam")
        .waitFor();
      await card.getByRole("button", { name: "Başvuruyu incele" }).click();
      await card.getByRole("button", { name: "Teklif gönder" }).click();
      await card.getByText("Teklif gönderildi").waitFor();
      await link("Aday girişi").click();
      const signIn = async () => {
        await page.getByLabel("Örnek kullanıcı adı").fill(issued[1]);
        await page.getByLabel("Örnek aday kodu").fill(issued[2]);
        await btn("Aday girişi yap").click();
        await heading("Aday çalışma alanı").waitFor();
      };
      await page.getByLabel("Örnek kullanıcı adı").fill(issued[1]);
      await page.getByLabel("Örnek aday kodu").fill("TEST-wrongcode12");
      await btn("Aday girişi yap").click();
      await page.locator("#feedback[data-error=true]").waitFor();
      assert.equal(
        await page.getByLabel("Örnek kullanıcı adı").inputValue(),
        issued[1],
      );
      assert.equal(await page.getByLabel("Örnek aday kodu").inputValue(), "");
      await signIn();
      await card.getByRole("button", { name: "Teklifi kabul et" }).click();
      await card.getByText("Teklif kabul edildi").waitFor();
      for (const [dir, station] of [
        ["Girişi kaydet", 1],
        ["Çıkışı kaydet", 2],
      ]) {
        await link("Tesis paneli").click();
        await btn("Kapı hesabını kullan").click();
        await heading("Vardiya ve yoklama").waitFor();
        await themeCheck();
        if (station===1) await page.screenshot({path:"test-results/concorde-gate-"+width+".png",fullPage:true});
        await card
          .getByRole("button", { name: station + ". istasyon QR" })
          .click();
        await page
          .getByRole("img", {
            name: "İstasyon " + station + " için örnek kapı QR kodu",
          })
          .waitFor();
        assert.equal(
          await page
            .getByRole("img", {
              name: "İstasyon " + station + " için örnek kapı QR kodu",
            })
            .evaluate((img) => img.naturalWidth),
          260,
        );
        await btn("Kodu aday ekranına taşı").click();
        await link("Aday girişi").click();
        await signIn();
        await card.getByRole("button", { name: dir }).click();
        await card
          .getByText(
            dir === "Girişi kaydet" ? "Giriş kaydedildi" : "Çıkış kaydedildi",
          )
          .waitFor();
      }
      await link("Tesis paneli").click();
      await btn("İK hesabını kullan").click();
      await heading("Genel bakış").waitFor();
      await btn("Örnek bordro").click();
      await card
        .getByRole("button", { name: "Örnek bordroyu hesapla" })
        .click();
      await card.getByText(/870/).waitFor();
      await page.reload();
      await heading("Genel bakış").waitFor();
      await btn("Örnek bordro").click();
      await card.getByText(/870/).waitFor();
      const separate = await browser.newPage();
      await separate.goto(origin + "/");
      await separate
        .getByRole("heading", { name: "Banket servis görevlisi" })
        .waitFor();
      assert.equal(
        await separate
          .getByRole("heading", { name: "Etkinlik kurulum görevlisi" })
          .count(),
        0,
      );
      await separate.close();
      await checks();
      assert.deepEqual(observer, []);
      page.once("dialog", (dialog) => dialog.accept());
      await btn("Örnek odayı sıfırla").click();
      await heading("Tesis yönetimi girişi").waitFor();
      await page.close();
      console.log(
        "Concorde public → candidate → HR → both QR stations → payroll, separate room and reset:",
        width,
        "px.",
      );
    }
  } finally {
    await browser.close();
  }
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
}
