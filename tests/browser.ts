import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { chromium, type Page } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
import jsQR from "jsqr";

const schema = "browser_test_" + randomBytes(8).toString("hex");
process.env.PGOPTIONS = "-c search_path=" + schema + ",public";
process.env.DEMO_PASSWORD = randomBytes(16).toString("hex");
const { db } = await import("../server/core.ts");
const { migrate, seed } = await import("../server/setup.ts");
const { application } = await import("../server/api.ts");
let now = Date.parse("2026-03-16T13:00:00Z");
const server = application(() => now).listen(0, "127.0.0.1");
await once(server, "listening");
const host = "http://127.0.0.1:" + (server.address() as { port: number }).port;
const password = process.env.DEMO_PASSWORD;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-dev-shm-usage", "--disable-gpu"],
});
const errors: string[] = [];
let current: Page | undefined;
async function view(p: Page, name: string) {
  await p.evaluate(() => document.fonts.ready);
  await p.mouse.click(2, 2);
  await p.screenshot({ path: "test-results/" + name + ".png" });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Taşma: " + name,
  );
}
async function login(role: string, width = 1440, height = 960) {
  const p = await browser.newPage({
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  current = p;
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(host + "/giris");
  if (role === "hr") await view(p, "giris");
  await p.locator("[name=login]").fill("kiyi." + role);
  await p.locator("[name=password]").fill(password);
  await p.keyboard.press("Enter");
  await p.locator("main h1").waitFor();
  // Every protected role must inherit the same actual brand and ambient surface.
  const theme = await p.evaluate(() => ({
    primary: getComputedStyle(document.documentElement).getPropertyValue("--brand-primary").trim().toLowerCase(),
    ambient: [getComputedStyle(document.documentElement).backgroundImage, getComputedStyle(document.body).backgroundImage,getComputedStyle(document.body,"::before").backgroundImage,getComputedStyle(document.querySelector(".shell") ?? document.body).backgroundImage].join(" "),
  }));
  assert.equal(theme.primary, "#163c3a", "Marka rengi: "+role);
  assert.match(theme.ambient, /gradient/, "Ortam yüzeyi: "+role);
  console.log("Korumalı rol marka yüzeyi:", role);
  return p;
}
async function click(p: Page, name: string) {
  current = p;
  const b = p.getByRole("button", { name, exact: true }).first();
  await b.click();
}
async function confirm(p: Page, data: Record<string, string> = {}) {
  const d = p.locator("dialog");
  await d.waitFor();
  for (const [key, value] of Object.entries(data))
    await d.locator("[name=" + key + "]").fill(value);
  await d.getByRole("button", { name: "Onayla", exact: true }).press("Enter");
  await d.waitFor({ state: "hidden" });
}
async function download(p: Page, label: string) {
  const wait = p.waitForEvent("download");
  await click(p, label);
  return readFile(await (await wait).path(), "utf8");
}
async function decode(p: Page) {
  const src = await p.locator(".gate>img").getAttribute("src");
  const { data, info } = await sharp(Buffer.from(src!.split(",")[1], "base64"))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)!.data;
}
try {
  await db.query(
    "create extension if not exists btree_gist with schema public",
  );
  await db.query("create schema " + schema);
  await migrate();
  await seed(now);
  const hr = await login("hr");
  await hr
    .getByRole("region", { name: "Departman dağılımı tablosu" })
    .waitFor();
  await view(hr, "hotel");
  await hr.setViewportSize({ width: 320, height: 900 });
  await view(hr, "hotel-panel-mobil");
  await hr.setViewportSize({ width: 1440, height: 960 });
  await hr.getByLabel("Başlangıç", { exact: true }).fill("2026-01-01");
  await hr.getByLabel("Bitiş", { exact: true }).fill("2026-01-02");
  await click(hr, "Uygula");
  await hr.getByText("0 / 0 dolu kontenjan").waitFor();
  await click(hr, "Organizasyon");
  await click(hr, "Yayınla");
  const publication = hr.getByRole("dialog");
  await publication
    .getByRole("button", { name: "İlanı yayınla", exact: true })
    .click();
  await publication.waitFor({ state: "hidden" });
  await click(hr, "Vardiyalar");
  await hr.getByLabel("Görünüm").selectOption("month");
  await hr.getByRole("heading", { name: "Planlama takvimi" }).waitFor();
  await hr.getByLabel("Görünüm").selectOption("week");
  const gala = hr
    .locator(".plan-calendar article")
    .filter({ hasText: "Gala servisi" })
    .first();
  await gala.dragTo(hr.locator(".plan-calendar > section").nth(1));
  const move = hr.getByRole("dialog");
  await move
    .getByRole("heading", { name: "Vardiya tarihini değiştir" })
    .waitFor();
  await move.locator("[name=end]").fill("2026-03-16T10:00");
  await move.locator("[name=reason]").fill("TEST geçersiz taşıma");
  await move.getByRole("button", { name: "Onayla", exact: true }).click();
  await move.getByRole("alert").getByText("Yeni saatler geçersiz.").waitFor();
  await move.getByRole("button", { name: "Kapat" }).click();
  await gala.waitFor();
  await view(hr, "vardiya-planlama");

  const guest = await browser.newPage({
    viewport: { width: 320, height: 900 },
  });
  await guest.goto(host);
  await guest
    .getByRole("heading", { name: "Her vardiya yerli yerinde." })
    .waitFor();
  await view(guest, "public-320");
  await guest
    .getByRole("link", { name: "İlanları gör", exact: true })
    .first()
    .click();
  await guest.getByRole("link", { name: "Kıyı Grand", exact: true }).click();
  await guest
    .getByRole("link", { name: "İlanı incele ve giriş yap" })
    .first()
    .click();
  await guest.getByRole("heading", { name: "Oturum aç" }).waitFor();
  assert.match(new URL(guest.url()).pathname, /^\/ilan\/kiyi\//);
  await guest.goto(host + "/demo");
  await guest.locator("[name=sampleName]").fill("TEST TESIS 02");
  await guest.getByRole("button", { name: "Demo talebini kaydet" }).click();
  await guest
    .getByRole("status")
    .filter({ hasText: "Pilot talep kaydedildi" })
    .waitFor();
  await view(guest, "public-demo-320");
  await guest.close();
  const worker = await login("worker", 390, 844);
  await worker.goto(host + "/app/profil");
  await click(worker, "Kariyer profilini düzenle");
  await worker.getByLabel("Mesleki biyografi").fill("TEST vardiya deneyimi");
  await worker.getByLabel("Görünürlük").selectOption("application");
  await worker.getByLabel("Bu tesisten vardiya daveti almak istiyorum").check();
  await click(worker, "Kariyer profilini kaydet");
  await worker.getByText("Kariyer profiliniz kaydedildi.").waitFor();
  await worker.getByText("TEST vardiya deneyimi", { exact: true }).waitFor();
  const cvDownload = worker.waitForEvent("download");
  await worker.getByRole("link", { name: "CV dosyasını indir" }).click();
  assert.match(
    await readFile(await (await cvDownload).path(), "utf8"),
    /TEST vardiya deneyimi/,
  );
  await view(worker, "kariyer-profili");
  await click(worker, "İlanlar");
  await view(worker, "ilanlar");
  assert.equal(new URL(worker.url()).pathname, "/app/ilanlar");
  await worker.reload();
  await worker.getByRole("heading", { name: "Açık ilanlar" }).waitFor();
  const menu = worker.getByRole("button", { name: "Menü", exact: true });
  await menu.focus();
  await menu.press("Enter");
  await worker.getByRole("dialog", { name: "Uygulama menüsü" }).waitFor();
  await worker.keyboard.press("Escape");
  await worker
    .getByRole("dialog", { name: "Uygulama menüsü" })
    .waitFor({ state: "hidden" });
  await worker.waitForFunction(
    () => document.activeElement?.id === "mobile-menu-trigger",
  );

  const firstListing = worker.getByRole("link", { name: /^Detay/ }).first();
  await firstListing.click();
  await worker.getByRole("heading", { name: "Vardiya ayrıntısı" }).waitFor();
  await click(worker, "Kaydet");
  await worker.getByText("İlan kaydedildi.").waitFor();
  await worker.reload();
  await worker.getByRole("button", { name: "Kaydı kaldır" }).waitFor();
  await click(worker, "Başvur");
  await confirm(worker);
  await worker.goto(host + "/app/basvurular");
  await worker.getByRole("link", { name: "Başvuruyu incele" }).click();
  await worker.getByText("Başvuru gönderildi").waitFor();
  await worker.reload();
  await worker.getByText("Başvuru gönderildi").waitFor();
  await view(worker, "basvuru-gecmisi");
  await click(worker, "Başvuru hakkında mesaj");
  await worker.waitForURL(/\/app\/mesajlar\//);
  assert.match(new URL(worker.url()).pathname, /^\/app\/mesajlar\//);
  await worker.getByLabel("Mesajınız").fill("TEST görüşme mesajı");
  await worker.context().setOffline(true);
  await worker
    .getByText("Bağlantı yok; gönderim yapılmıyor.", { exact: false })
    .waitFor();
  assert.equal(
    await worker.getByLabel("Mesajınız").inputValue(),
    "TEST görüşme mesajı",
  );
  assert.equal(
    await worker
      .getByRole("button", { name: "Mesajı gönder", exact: true })
      .isEnabled(),
    false,
  );
  await worker.context().setOffline(false);
  await click(worker, "Mesajı gönder");
  await worker
    .locator(".conversation li")
    .getByText("TEST görüşme mesajı", { exact: true })
    .waitFor();
  await view(worker, "mesajlar");

  await click(hr, "Yenile");
  await click(hr, "Aday havuzu");
  await hr.getByLabel("Aday listesi").selectOption("invite");
  await click(hr, "Filtrele");
  await hr.getByRole("button", { name: "Vardiyaya davet et" }).waitFor();
  await hr.getByText("Duru C.", { exact: true }).waitFor({ state: "hidden" });
  await view(hr, "ik-aday-havuzu");
  await hr.locator("nav").getByText("Başvurular").click();
  await click(hr, "Pano görünümü");
  await hr.getByRole("region", { name: "İnceleme", exact: true }).waitFor();
  await view(hr, "ik-basvuru-panosu");
  await click(hr, "Liste görünümü");
  await click(hr, "Kariyer profili");
  await hr.getByText("TEST vardiya deneyimi", { exact: true }).waitFor();
  await click(hr, "Teklif ver");
  await confirm(hr);
  await click(worker, "Yenile");
  await worker.goto(host + "/app/teklifler");
  await click(worker, "Kabul et");
  await confirm(worker);
  await click(worker, "Vardiyalarım");
  await worker.getByRole("heading", { name: "Vardiya takvimim" }).waitFor();
  await worker.getByLabel("Dönem").selectOption("upcoming");
  await worker.waitForFunction(
    () => document.querySelectorAll("main .line").length > 0,
  );
  await view(worker, "vardiya-takvimi");
  await click(worker, "Ana sayfa");
  await worker.getByRole("heading", { name: "Vardiya önerileri" }).waitFor();
  await worker
    .getByText("Yetersiz profil verisi", { exact: false })
    .first()
    .waitFor();
  await view(worker, "vardiya-onerileri");
  await view(worker, "mobil");
  const gate = await login("gate", 1024, 840);
  await gate.locator(".gate>img").waitFor();
  await view(gate, "kiosk");
  await gate.getByLabel("QR geçerlilik süresi").waitFor();
  await gate.context().setOffline(true);
  await gate
    .getByRole("alert")
    .getByText("Bağlantı kesildi. Eski QR okutulamaz.")
    .waitFor();
  await gate.locator(".gate>img").waitFor({ state: "hidden" });
  await view(gate, "kiosk-baglanti-yok");
  await gate.context().setOffline(false);
  await gate.locator(".gate>img").waitFor();

  await click(worker, "QR okut");
  await confirm(worker, { code: await decode(gate) });
  now += 120 * 60000;
  await gate.reload();
  await gate.locator(".gate>img").waitFor();
  await click(worker, "QR okut");
  await confirm(worker, { code: await decode(gate) });
  const lead = await login("lead", 1024, 900);
  await click(lead, "Canlı puantaj");
  await view(lead, "puantaj");
  await click(lead, "Puantajı onayla");
  await confirm(lead, { reason: "Kontrol tamam" });
  const prep = await login("prepare");
  await click(prep, "Dönem oluştur");
  await confirm(prep, { password });
  const ledger = await download(prep, "Kesinti şablonu");
  await click(prep, "Muhasebe içe aktar");
  await confirm(prep, { password, csv: ledger.replace(",,", ",1000,2500") });
  const approve = await login("approve");
  await click(approve, "Dönemi onayla");
  await confirm(approve, { password });
  await click(prep, "Yenile");
  await click(prep, "Ödeme grubu oluştur");
  await confirm(prep, { password });
  await click(approve, "Yenile");
  await click(approve, "Mutabakat");
  await click(approve, "Grubu onayla");
  await confirm(approve, { password });
  await click(prep, "Yenile");
  await click(prep, "Mutabakat");
  await download(prep, "Test CSV");
  await click(prep, "Gönderildi olarak işaretle");
  await confirm(prep, { password });
  const result = await download(prep, "Örnek sonuç");
  await click(prep, "Sonuç yükle");
  await confirm(prep, { csv: result, password });
  await view(prep, "mutabakat");
  await click(worker, "Yenile");
  await click(worker, "Kazancım");
  await worker
    .locator(".line .badge")
    .getByText("Ödendi", { exact: true })
    .waitFor();
  const receipt = await download(worker, "Test dekontunu indir");
  assert.match(receipt, /TEST,SIM-/);
  await view(worker, "odendi");
  for (const width of [320, 390, 768]) {
    await worker.setViewportSize({ width, height: 844 });
    for (const page of [
      "Ana sayfa",
      "İlanlar",
      "Vardiyalarım",
      "Kazancım",
      "Profilim",
    ]) {
      await click(worker, page);
      await view(worker, page + width);
    }
  }
  for (const [page, role] of [
    [hr, "hr"],
    [lead, "lead"],
    [prep, "prepare"],
    [approve, "approve"],
    [gate, "gate"],
    [worker, "worker"],
  ] as const) {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await view(page, role + "-role-" + width);
    }
  }
  for (const role of ["admin", "platform"]) {
    const page = await login(role);
    if (role === "platform") {
      await page.getByRole("heading", { name: "Platform yönetimi" }).waitFor();
      await page
        .getByRole("heading", { name: "Sağlık ve entegrasyonlar" })
        .waitFor();
      await page
        .getByRole("button", { name: "Pilot paketi değiştir" })
        .first()
        .waitFor();
      await view(page, "platform-yonetimi");
    }
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await view(page, role + "-role-" + width);
    }
  }
  const installCheck = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await installCheck.goto(host + "/");
  await installCheck.evaluate(() => navigator.serviceWorker.ready);
  await installCheck.waitForFunction(
    () => navigator.serviceWorker.controller !== null,
  );
  const cached = await installCheck.evaluate(async () => {
    const keys = await caches.keys();
    const cache = await caches.open(
      keys.find((k) => k.startsWith("livestaff-offline-"))!,
    );
    return (await cache.keys()).map((r) => new URL(r.url).pathname);
  });
  assert.deepEqual(cached, ["/offline.html"]);
  await installCheck.context().setOffline(true);
  await installCheck.goto(host + "/app/profil");
  await installCheck
    .getByRole("heading", { name: "Bağlantınız kesildi." })
    .waitFor();
  await installCheck
    .locator('meta[name="theme-color"][content="#163c3a"]')
    .waitFor({ state: "attached" });
  assert.match(await installCheck.evaluate(() => getComputedStyle(document.body).backgroundImage), /gradient/);
  await installCheck.close();
  const newWorker = await browser.newPage({
    viewport: { width: 390, height: 900 },
  });
  newWorker.setDefaultTimeout(7500);
  await newWorker.goto(host + "/kayit");
  await newWorker.locator("[name=name]").fill("TEST YENI CALISAN");
  await newWorker.locator("[name=login]").fill("kiyi.browser-wizard");
  await newWorker.locator("[name=password]").fill(password);
  await click(newWorker, "Kaydol");
  await click(newWorker, "Profilim");
  assert.equal(
    await newWorker
      .locator(".onboarding-steps [aria-current=step]")
      .innerText(),
    "1. İş bilgileri",
  );
  await newWorker.locator("[name=region]").selectOption("Lefkoşa");
  await newWorker.locator("[name=specialty]").selectOption("Banket servisi");
  await newWorker.locator("[name=experience]").selectOption("İlk vardiya");
  await click(newWorker, "Kaydet ve devam et");
  await newWorker.locator("[name=language]").waitFor();
  assert.equal(
    await newWorker
      .locator(".onboarding-steps [aria-current=step]")
      .innerText(),
    "2. Dil ve uygunluk",
  );
  await newWorker.reload();
  await newWorker.locator("[name=language]").selectOption("Türkçe");
  await newWorker.locator("[name=availability]").selectOption("Akşam");
  await newWorker
    .locator("[name=transport]")
    .selectOption("Servis tercih ederim");
  await click(newWorker, "Kaydet ve devam et");
  await newWorker.locator("[name=credential]").selectOption("Örnek belge yok");
  await newWorker.locator("[name=consent]").check();
  await click(newWorker, "Kaydet ve devam et");
  await view(newWorker, "onboarding-preview");
  await click(newWorker, "İK incelemesine gönder");
  await newWorker.getByText("Profil İK incelemesine gönderildi.").waitFor();
  await newWorker.close();
  assert.deepEqual(errors, []);
  console.log(
    "Chromium: İK > çalışan > QR görselini çöz > puantaj > iki yetkili > test sonucu > Ödendi.",
  );
} catch (e) {
  console.error(errors);
  if (current)
    console.error((await current.locator("body").innerText()).slice(-800));
  throw e;
} finally {
  await browser.close();
  server.close();
  await db.query("drop schema if exists " + schema + " cascade");
  await db.end();
}
