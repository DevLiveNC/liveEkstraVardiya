/* global document, innerWidth */
import process from "node:process";
import console from "node:console";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = new URL(process.env.DEMO_BASE_URL ?? "http://127.0.0.1:4097");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  for (const width of [320, 1280]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      serviceWorkers: "block",
    });
    const violations = [];
    page.on("pageerror", (e) => violations.push(e.message));
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (
        url.origin !== origin.origin ||
        url.pathname.startsWith("/api/") ||
        request.method() !== "GET"
      )
        violations.push(request.method() + " " + url.pathname);
    });
    const res = await page.goto(new URL("/concorde-demo/", origin).href);
    assert.equal(res.status(), 200);
    await page.getByRole("heading", { name: "Concorde Bafra" }).waitFor();
    assert.equal(
      await page.locator("meta[name=robots]").getAttribute("content"),
      "noindex, nofollow, noarchive",
    );
    const nav = page.getByRole("navigation", { name: "Demo bölümleri" });
    const stage = page.getByRole("region", { name: "Genel bakış" });
    await stage.getByRole("heading", { name: "Genel bakış" }).waitFor();
    const go = async (label) => {
      await nav.getByRole("button", { name: label, exact: true }).click();
      await page.getByRole("heading", { name: label, exact: true }).waitFor();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        label,
      );
      assert.equal(
        await page.evaluate(() => document.activeElement?.id),
        "stage-heading",
      );
    };
    await stage.getByText("Test Yetkilisi", { exact: true }).waitFor();
    await stage.getByText("120 temsili çalışan", { exact: false }).waitFor();
    await go("İlan yönetimi");
    await page.getByText("Test Yetkilisi", { exact: true }).waitFor();
    await page.getByLabel("Görev").selectOption("3");
    await page.getByLabel("Kontenjan").selectOption("3");
    await page
      .getByRole("button", { name: "İlanı demo içinde yayımla" })
      .click();
    await go("Aday görünümü");
    const card = () =>
      page
        .getByRole("article")
        .filter({ hasText: "Etkinlik kurulum görevlisi" });
    await card().getByRole("button", { name: "Başvur", exact: true }).click();
    assert.equal(
      await card().getByRole("button", { name: "Başvur", exact: true }).count(),
      0,
    );
    await go("Başvurular");
    await page.getByText("Test Yetkilisi", { exact: true }).waitFor();
    await card()
      .getByRole("button", { name: "Teklif gönder", exact: true })
      .click();
    await go("Aday görünümü");
    await card().getByRole("button", { name: "Teklifi kabul et" }).click();
    await go("Vardiya ve yoklama");
    const peak = page.getByLabel("Temsili akşam yoğunluğu");
    for (const value of ["17.00–17.15", "120", "2"])
      await peak.getByText(value, { exact: true }).waitFor();
    await card().getByLabel("Yoklama kodu").fill("YANLIS");
    await card().getByRole("button", { name: "Girişi kaydet" }).click();
    await page.getByText("Örnek kod eşleşmedi.", { exact: false }).waitFor();
    const code = await card().locator("code").innerText();
    await card().getByLabel("Yoklama kodu").fill(code);
    await card().getByRole("button", { name: "Girişi kaydet" }).click();
    await card().getByLabel("Yoklama kodu").fill(code);
    await card().getByRole("button", { name: "Çıkışı kaydet" }).click();
    await go("Örnek bordro");
    await card()
      .getByRole("button", { name: "Örnek bordroyu hesapla" })
      .click();
    assert.match(await card().innerText(), /870/);
    await page.getByRole("button", { name: "Demoyu sıfırla" }).click();
    await go("Aday görünümü");
    assert.equal(await card().count(), 0);
    assert.equal(await page.getByRole("article").count(), 2);
    await page.reload();
    await page
      .getByRole("heading", { name: "Genel bakış", exact: true })
      .waitFor();
    assert.deepEqual(violations, []);
    if (process.env.DEMO_SCREENSHOTS)
      await page.screenshot({
        path: process.env.DEMO_SCREENSHOTS + "/concorde-" + width + ".png",
        fullPage: true,
      });
    await page.close();
    console.log("Concorde demo passed:", width, "px");
  }
} finally {
  await browser.close();
}
