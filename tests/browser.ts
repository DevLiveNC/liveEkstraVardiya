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
  await p.goto(host);
  if (role === "hr") await view(p, "giris");
  await p.locator("[name=login]").fill("kiyi." + role);
  await p.locator("[name=password]").fill(password);
  await p.keyboard.press("Enter");
  await p.locator("main h1").waitFor();
  return p;
}
async function click(p: Page, name: string) {
  current = p;
  const b = p.getByRole("button", { name, exact: true }).first();
  await b.focus();
  await b.press("Enter");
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
  await view(hr, "hotel");
  await click(hr, "Yayınla");
  await confirm(hr);
  const worker = await login("worker", 390, 844);
  await click(worker, "İlanlar");
  await view(worker, "ilanlar");
  await click(worker, "Başvur");
  await confirm(worker);
  await click(hr, "Yenile");
  await hr.locator("nav").getByText("Başvurular").click();
  await click(hr, "Teklif ver");
  await confirm(hr);
  await click(worker, "Yenile");
  await click(worker, "Vardiyalarım");
  await click(worker, "Kabul et");
  await confirm(worker);
  await click(worker, "Ana sayfa");
  await view(worker, "mobil");
  const gate = await login("gate", 1024, 840);
  await gate.locator(".gate>img").waitFor();
  await view(gate, "kiosk");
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
  await worker.getByText("Ödendi", { exact: true }).waitFor();
  await view(worker, "odendi");
  for (const width of [320, 390, 768]) {
    await worker.setViewportSize({ width, height: 844 });
    for (const page of ["Ana sayfa", "İlanlar", "Vardiyalarım", "Kazancım"]) {
      await click(worker, page);
      await view(worker, page + width);
    }
  }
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
