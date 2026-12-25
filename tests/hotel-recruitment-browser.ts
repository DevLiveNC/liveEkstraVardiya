import { randomBytes } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";

const schema = "hotel_recruit_" + randomBytes(8).toString("hex");
process.env.PGOPTIONS = "-c search_path=" + schema + ",public";
process.env.DEMO_PASSWORD = randomBytes(16).toString("hex");
const { db } = await import("../server/core.ts");
const { migrate, seed } = await import("../server/setup.ts");
const { application } = await import("../server/api.ts");
const now = Date.parse("2026-03-16T13:00:00Z");
const server = application(() => now).listen(0, "127.0.0.1");
await once(server, "listening");
const host = "http://127.0.0.1:" + (server.address() as { port: number }).port;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-dev-shm-usage"],
});
const errors: string[] = [];
const title = "Banket Servis Ekibi";
async function login(role: "hr" | "lead" | "worker", width: number) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(7500);
  await page.goto(host + "/giris");
  await page.locator("[name=login]").fill("kiyi." + role);
  await page.locator("[name=password]").fill(process.env.DEMO_PASSWORD!);
  await page.keyboard.press("Enter");
  await page.locator("main h1").waitFor();
  return page;
}
async function actions(page: Page, name: string) {
  await page.getByRole("button", { name, exact: true }).click();
}
async function screenshot(page: Page, name: string, modal = false) {
  await page.screenshot({ path: "test-results/recruitment-" + name + ".png" });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
    "Sayfa taşması: " + name,
  );
  if (modal) {
    assert.equal(
      await page
        .locator("dialog")
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
      true,
      "Form taşması: " + name,
    );
  }
}
try {
  await db.query(
    "create extension if not exists btree_gist with schema public",
  );
  await db.query("create schema " + schema);
  await migrate();
  await seed(now);
  const hr = await login("hr", 1440);
  await hr.getByRole("heading", { name: "İşe alım, tek bakışta" }).waitFor();
  await hr.getByRole("heading", { name: "Kontenjan doluluk oranı" }).waitFor();
  await hr.getByRole("button", { name: "7 gün", exact: true }).click();
  await hr
    .getByRole("button", { name: "7 gün", exact: true })
    .getAttribute("aria-pressed")
    .then((v) => assert.equal(v, "true"));
  await hr.getByRole("button", { name: "Bugün", exact: true }).click();
  await hr
    .getByRole("button", { name: "Bugün", exact: true })
    .getAttribute("aria-pressed")
    .then((v) => assert.equal(v, "true"));
  await hr
    .getByRole("region", { name: "Otel operasyon genel bakışı" })
    .getByRole("button", { name: /Vardiyalara git/ })
    .click();
  await hr.getByRole("heading", { name: "Vardiya takvimi" }).waitFor();
  assert.ok(await hr.getByLabel("Tarih", { exact: true }).inputValue());
  await hr.locator(".filters").getByRole("button", { name: "Filtreleri temizle", exact: true }).click();
  assert.equal(await hr.getByLabel("Tarih", { exact: true }).inputValue(), "");
  await hr
    .getByRole("button", { name: "Genel bakış", exact: true })
    .first()
    .click();
  await hr.getByRole("heading", { name: "Kontenjan doluluk oranı" }).waitFor();
  await screenshot(hr, "dashboard-desktop");
  await hr.setViewportSize({ width: 320, height: 900 });
  await screenshot(hr, "dashboard-mobile");
  await hr.setViewportSize({ width: 1440, height: 900 });
  await actions(hr, "İlanları yönet");
  await hr.getByRole("heading", { name: "Personel ilanları" }).waitFor();
  await screenshot(hr, "list-desktop");
  await hr.setViewportSize({ width: 320, height: 900 });
  await screenshot(hr, "list-mobile");
  await actions(hr, "Yeni ilan");
  const dialog = hr.getByRole("dialog");
  await dialog.getByLabel("Departman").selectOption({ index: 1 });
  await dialog.getByLabel("Çalışma alanı").fill("Test Banket Salonu");
  await dialog.getByLabel("Pozisyon adı").fill(title);
  await dialog.getByLabel("Kontenjan").fill("2");
  await dialog.getByLabel("Ücret (TL)").fill("1500,50");
  await dialog.getByLabel("Vardiya bütçesi (TL)").fill("3000");
  await dialog.getByLabel("Buluşma noktası").fill("Test personel kapısı");
  await dialog
    .getByLabel("Koşullar ve iptal")
    .fill("Yalnız sentetik yerel test.");
  await dialog.getByRole("button", { name: "Pozisyon ekle" }).click();
  await dialog.getByRole("button", { name: "Pozisyon 2 kaldır" }).click();
  await screenshot(hr, "form-mobile", true);
  await actions(hr, "İlan önizlemesine geç");
  await dialog
    .getByText("Bu bütçe ilanı yayınlamak için yetersiz.", { exact: false })
    .waitFor();
  assert.equal(
    await dialog.getByRole("button", { name: "Taslağı kaydet" }).isDisabled(),
    true,
  );
  await actions(hr, "Bilgileri düzenle");
  assert.equal(await dialog.getByLabel("Pozisyon adı").inputValue(), title);
  await dialog.getByLabel("Vardiya bütçesi (TL)").fill("3001");
  await actions(hr, "İlan önizlemesine geç");
  await dialog.getByRole("heading", { name: "Test Banket Salonu" }).waitFor();
  await screenshot(hr, "draft-mobile", true);
  await actions(hr, "Kaydet ve yayın kontrolüne geç");
  // Publication preview is asynchronous. Require the button to become actionable, not merely visible.
  await dialog
    .getByRole("button", { name: "İlanı yayınla" })
    .click({ trial: true });
  assert.equal(
    await dialog.getByRole("button", { name: "İlanı yayınla" }).isEnabled(),
    true,
  );
  await screenshot(hr, "publication-mobile", true);
  await actions(hr, "İlanı yayınla");
  await dialog.waitFor({ state: "hidden" });
  await hr.getByText("İlan yayınlandı.", { exact: false }).waitFor();
  await hr.getByLabel("İlan ara").fill("banket servis");
  await hr.getByLabel("İlan durumu", { exact: true }).selectOption("open");
  const record = hr
    .getByRole("listitem")
    .filter({ has: hr.getByRole("heading", { name: title }) })
    .last();
  await record.getByText("Başvuruya açık", { exact: true }).waitFor();
  await record.getByText("Aday ilan bağlantıları (1)").click();
  const url = await record
    .getByRole("textbox", { name: title + " aday ilan bağlantısı" })
    .inputValue();
  const worker = await login("worker", 390);
  await worker.goto(url);
  await worker.getByRole("heading", { name: "Vardiya ayrıntısı" }).waitFor();
  await worker.getByText(title, { exact: true }).first().waitFor();
  await screenshot(worker, "candidate-link-mobile");
  const lead = await login("lead", 390);
  await actions(lead, "İlanları yönet");
  assert.equal(
    await lead.getByRole("button", { name: "Yayınla", exact: true }).count(),
    0,
  );
  await lead.getByRole("button", { name: "Yeni ilan" }).click();
  assert.equal(
    await lead.getByRole("dialog").getByLabel("Departman").count(),
    0,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Otel işe alımı: 320/390/1440 px, taslak düzeltme, yayın kontrolü, aday bağlantısı, İK ve departman yetkisi doğrulandı.",
  );
} finally {
  await browser.close();
  await db.query("drop schema if exists " + schema + " cascade");
  await db.end();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}
