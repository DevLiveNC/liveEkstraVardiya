import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { chromium } from "playwright";
import assert from "node:assert/strict";

const schema = "browser_test_" + randomBytes(8).toString("hex");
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
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--disable-gpu", "--disable-dev-shm-usage"],
});
try {
  await db.query(
    "create extension if not exists btree_gist with schema public",
  );
  await db.query("create schema " + schema);
  await migrate();
  await seed(now);
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(4500);
    await page.goto(host);
    await page
      .getByRole("heading", { name: "Her vardiya yerli yerinde." })
      .waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.ok(
      await page
        .getByRole("link", { name: "İlanları gör", exact: true })
        .isVisible(),
    );
    await page.screenshot({
      path: "test-results/candidate-landing-" + width + ".png",
      fullPage: true,
    });
    await page
      .getByRole("searchbox", { name: "Görev veya çalışma alanı" })
      .fill("bulunmayacak-sentetik");
    await page.getByRole("combobox", { name: "Tesis" }).selectOption("kiyi");
    await page.getByRole("button", { name: "İlan ara" }).click();
    await page.getByText("Aramana uygun ilan bulunamadı.").waitFor();
    assert.match(page.url(), /ilanlar\?tesis=kiyi&q=bulunmayacak-sentetik$/);
    await page.getByRole("link", { name: "Filtreleri temizle" }).click();
    await page
      .getByRole("link", { name: "İlanı incele ve giriş yap" })
      .first()
      .waitFor();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({
      path: "test-results/candidate-catalog-" + width + ".png",
      fullPage: true,
    });
    const card = page.locator(".staff-card").first();
    const title = await card.locator("h3").textContent();
    await card.getByRole("link").click();
    await page.getByRole("heading", { name: "Oturum aç" }).waitFor();
    await page.getByRole("heading", { name: title ?? "" }).waitFor();
    if (width === 390) {
      const slug = await page.getByLabel("Tesis kodu").inputValue();
      await page.getByLabel("Kullanıcı adı").fill(slug + ".worker");
      await page.locator("[name=password]").fill("sentetik-yanlis-parola");
      await page.getByRole("button", { name: "Devam et" }).click();
      await page
        .getByRole("alert")
        .getByText("Tesis, kullanıcı adı veya parola hatalı.")
        .waitFor();
      assert.equal(
        await page.getByLabel("Kullanıcı adı").inputValue(),
        slug + ".worker",
      );
      await page.locator("[name=password]").fill(process.env.DEMO_PASSWORD!);
      let loginRequests = 0;
      page.on("request", (req) => {
        if (req.url().endsWith("/api/login") && req.method() === "POST")
          loginRequests++;
      });
      await page.locator("form.auth-form").evaluate((form: HTMLFormElement) => {
        form.requestSubmit();
        form.requestSubmit();
      });
      await page.getByRole("heading", { name: "Vardiya ayrıntısı" }).waitFor();
      assert.equal(loginRequests, 1);
      await page.getByRole("button", { name: "Başvur", exact: true }).waitFor();
    }
    await page.close();
  }
  console.log(
    "Landing, query/empty/reset, catalog, listing details and worker handoff passed at 320/390/768/1440.",
  );
} finally {
  await browser.close();
  await db.query("drop schema if exists " + schema + " cascade");
  await db.end();
  await new Promise<void>((ok) => server.close(() => ok()));
}
