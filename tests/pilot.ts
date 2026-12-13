import { test, after, before } from "node:test";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { once } from "node:events";
import sharp from "sharp";
import type { Row, Body } from "../server/core.ts";
const schema = "pilot_test_" + randomBytes(8).toString("hex");
process.env.PGOPTIONS = "-c search_path=" + schema + ",public";
process.env.DEMO_PASSWORD = randomBytes(16).toString("hex");
const { db, minute } = await import("../server/core.ts");
const { migrate, seed } = await import("../server/setup.ts");
const { application, jobs } = await import("../server/api.ts");
let now = Date.parse("2026-03-03T21:40:00Z");
const server = application(() => now).listen(0, "127.0.0.1");
await once(server, "listening");
const host = "http://127.0.0.1:" + (server.address() as { port: number }).port;
const password = process.env.DEMO_PASSWORD;
before(async () => {
  await db.query(
    "create extension if not exists btree_gist with schema public",
  );
  await db.query("create schema " + schema);
  await migrate();
  await seed(now);
});
after(async () => {
  server.close();
  await db.query("drop schema " + schema + " cascade");
  await db.end();
});
async function session(alias: string, slug = "kiyi") {
  let cookie = "";
  async function req(path: string, b?: Body, status = 200) {
    const r = await fetch(host + "/api/" + path, {
      method: b ? "POST" : "GET",
      body: b ? JSON.stringify(b) : undefined,
      headers: { cookie, "content-type": "application/json", "x-pilot": "1" },
    });
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie")!.split(";")[0];
    const data = await r.json();
    assert.equal(r.status, status, path + " " + b?.action + " " + data.error);
    return data;
  }
  await req("login", { login: slug + "." + alias, slug, password });
  return {
    req,
    act: (action: string, id?: string, b?: Body, status = 200) =>
      req("act", { action, id, ...b }, status),
    list: async (kind: string) =>
      ((await req("view")).rows as Row[]).filter((r) => r.kind === kind),
  };
}
const stamp = (delta: number) => new Date(now + delta * minute).toISOString();
const make = async (n = 1) => {
  const lead = await session("lead"),
    hr = await session("hr");
  const r = await lead.act("request", undefined, {
    positions: [{ title: "Gala", capacity: n, rate: 45000, mode: "shift" }],
    budget: 450000,
    venue: "Salon",
    dress: "Beyaz",
    shuttle: "Var",
    meeting: "Kapı",
    terms: "İK ile görüş",
    break: 0,
    start: stamp(5),
    end: stamp(65),
    deadline: stamp(4),
  });
  await lead.act("submit", r.id);
  await hr.act("publish", r.id);
  const shift = (await hr.list("shift")).find((x) => x.parent === r.id)!;
  return { hr, lead, shift };
};
const apply = async (
  ctx: Awaited<ReturnType<typeof make>>,
  alias = "worker",
  decision = "offer",
  deadline?: string,
) => {
  const worker = await session(alias);
  const app = await worker.act("apply", ctx.shift.id);
  await ctx.hr.act("decide", app.id, { decision, deadline });
  const offer = (await worker.list("offer")).find((r) => r.parent === app.id);
  return {
    worker,
    app,
    offer: offer!,
    accept: (status = 200) =>
      worker.act("respond", offer!.id, { accept: true }, status),
  };
};
test("Şirket, tesis, belge, arama, maliyet ve rol sınırları", async () => {
  const w = await session("worker"),
    hr = await session("hr");
  const image = (
    await sharp({
      create: { width: 10, height: 10, channels: 3, background: "white" },
    })
      .png()
      .toBuffer()
  ).toString("base64");
  const doc = await w.act("document", undefined, {
    image,
    title: "Özel-belge",
    until: stamp(1500),
  });
  const link = (await hr.act("link", doc.id)).link;
  for (const site of ["ada", "tepe"]) {
    const other = await session("hr", site);
    assert.equal((await other.req("view?q=belge")).total, 0);
    await other.act("link", doc.id, {}, 404);
    await other.req(link.slice(5), undefined, 404);
  }
  await w.req("csv?type=ledger&id=" + doc.id, undefined, 403);
  await hr.req("kiosk", undefined, 403);
  assert.equal((await hr.list("bank")).length, 0);
  assert.equal((await (await session("platform")).list("document")).length, 0);
});
test("Eşzamanlı son yer, çakışma, yeniden teyit ve yedek kuyruğu", async () => {
  const c = await make(),
    a = await apply(c),
    b = await apply(c, "reserve");
  const settle = await Promise.allSettled([a.accept(), b.accept()]);
  assert.match(
    String(
      (settle.find((x) => x.status === "rejected") as PromiseRejectedResult)
        .reason,
    ),
    /Kontenjan/,
  );
  assert.equal(settle.filter((x) => x.status === "fulfilled").length, 1);
  const list = await c.hr.list("assignment");
  assert.equal(list.length, 1);
  const winner = settle[0].status === "fulfilled" ? "worker" : "reserve";
  const d = await make(),
    dup = await apply(d, winner);
  assert.match((await dup.accept(409)).error, /çakışıyor/);
  await c.hr.act("editShift", c.shift.id, {
    reason: "Yeni koşullar",
    rate: 55550,
  });
  assert.equal((await c.hr.list("assignment"))[0].state, "cancel");
  assert.equal(
    (await c.hr.list("offer")).filter((r) => r.data.terms.rate === 55550)
      .length,
    2,
  );
  assert.equal(
    (await c.hr.list("offer")).filter(
      (r) => r.data.shift === c.shift.id && r.data.terms.rate === 45000,
    ).length,
    2,
  );
  const e = await make();
  await apply(e, "third", "offer", stamp(1));
  const res = await apply(e, "worker", "reserve");
  now += 2 * minute;
  await jobs(now);
  await jobs(now);
  assert.equal(
    (await res.worker.list("offer")).filter((r) => r.parent === res.app.id)
      .length,
    1,
  );
});
test("QR, gece devri, düzeltme, itiraz, bordro, kısmi başarı, tekrar ve mutabakat", async () => {
  const c = await make(3),
    gate = await session("gate"),
    second = await session("gate", "tepe");
  const people = [];
  for (const alias of ["worker", "reserve", "third"]) {
    const w = await apply(c, alias);
    people.push({ w: w.worker, id: (await w.accept()).id });
  }
  const { w, id } = people[0];
  const ingress = (code: string, status: number) =>
    w.act("scan", id, { dir: "in", code }, status);
  await ingress((await second.req("kiosk")).code, 409);
  const old = (await gate.req("kiosk")).code;
  now += minute;
  await ingress(old, 409);
  const canceled = await session("gate"),
    bad = (await canceled.req("kiosk")).code;
  await canceled.req("logout", {});
  await ingress(bad, 409);
  const code = (await gate.req("kiosk")).code;
  await w.act("scan", id, { code, dir: "out" }, 409);
  for (const person of people)
    await person.w.act("scan", person.id, { code, dir: "in" });
  await ingress(code, 200);
  assert.equal((await w.list("event")).length, 1);
  now += 66 * minute;
  await jobs(now);
  assert.equal((await w.list("sheet"))[0].state, "review");
  const out = (await gate.req("kiosk")).code;
  for (const person of people)
    await person.w.act("scan", person.id, { code: out, dir: "out" });
  const sheet = (await w.list("sheet"))[0];
  assert.equal(sheet.data.actual, 66);
  assert.equal(sheet.parent, id);
  const correction = {
    start: stamp(-65),
    end: stamp(0),
    pause: 5,
    reason: "Mola düzeltildi",
  };
  await c.lead.act("correct", sheet.id, correction);
  assert.equal((await w.list("change"))[0].data.previous.actual, 66);
  for (const row of await c.lead.list("sheet"))
    await c.lead.act("approveSheet", row.id, { reason: "Kontrol tamam" });
  const dispute = await w.act("dispute", id, { reason: "Mola itirazı" });
  const prep = await session("prepare"),
    approve = await session("approve");
  const payload = {
    start: stamp(-250),
    end: stamp(260),
    label: "Mart",
    password,
  };
  await prep.act("period", undefined, payload, 409);
  await c.hr.act("resolveDispute", dispute.id, { reason: "Düzeltme uygun" });
  assert.equal((await w.list("dispute"))[0].state, "resolved");
  const p = await prep.act("period", undefined, payload);
  await prep.act("batch", p.id, { password }, 409);
  const ledger = (await prep.req("csv?type=ledger&id=" + p.id)).csv.replaceAll(
    ",,",
    ",500,1000",
  );
  await prep.act("ledger", p.id, { csv: ledger, password });
  await approve.act("confirmPeriod", p.id, { password });
  const batch = await prep.act("batch", p.id, { password });
  await prep.act("approveBatch", batch.id, { password }, 403);
  await approve.act("approveBatch", batch.id, { password });
  assert.equal((await w.list("transfer"))[0].state, "approved");
  await prep.act("send", batch.id, { password });
  const [head, one, two, three] = (
    await prep.req("csv?type=result&id=" + batch.id)
  ).csv.split("\n");
  const badFile = [
    head,
    one,
    two.replace(",OK", ",FAIL"),
    three.replace(",44500,", ",1,"),
  ].join("\n");
  for (let i = 0; i < 2; i++)
    await prep.act("reconcile", batch.id, { csv: badFile, password });
  assert.equal((await prep.list("result")).length, 3);
  const items = await prep.list("transfer");
  assert.deepEqual(items.map((a) => a.state).sort(), [
    "failed",
    "paid",
    "review",
  ]);
  const failed = items.find((r) => r.state === "failed")!;
  await prep.act("regroup", failed.id, { password }, 409);
  await approve.act("retry", failed.id, {
    password,
    reason: "Banka ret teyidi",
  });
  const retry = await prep.act("regroup", failed.id, { password });
  await prep.act("regroup", failed.id, { password }, 409);
  await approve.act("approveBatch", retry.id, { password });
  await prep.act("send", retry.id, { password });
  await prep.act("reconcile", retry.id, {
    password,
    csv: (await prep.req("csv?type=result&id=" + retry.id)).csv,
  });
  await prep.act("reconcile", batch.id, {
    password,
    csv: [head, three].join("\n"),
  });
  await approve.act("closePeriod", p.id, { password });
  assert.ok((await w.list("transfer")).some((r) => r.state === "paid"));
  await c.lead.act("correct", sheet.id, correction);
  assert.equal((await prep.list("difference")).length, 1);
  assert.equal((await prep.list("pay")).length, 3);
  for (const site of ["tepe", "ada"])
    await (
      await session("prepare", site)
    ).req("csv?type=result&id=" + batch.id, undefined, 404);
});
test("Aynı çalışan hesabı farklı tesislere ayrı profille girer; önceki oturum devredilmez", async () => {
  const w = await session("reserve");
  await w.act("join", undefined, { slug: "tepe", name: "Ekin T.", password });
  await w.req("context", { slug: "tepe", role: "worker", password });
  assert.equal((await w.list("profile")).length, 0);
  assert.equal((await w.list("assignment")).length, 0);
  await w.act("profile", undefined, {
    contact: "pilot@example.invalid",
    experience: "Bir sezon",
    availability: "Hafta sonu",
    skills: "Servis",
  });
  assert.equal((await w.list("profile"))[0].state, "pending");
  await w.req("context", { slug: "kiyi", role: "worker", password });
  assert.equal((await w.list("profile"))[0].state, "approved");
  await w.req("context", { slug: "ada", role: "worker", password }, 403);
});
test("Gerekçeli istisnaya farklı yetkili gerekir; bir kez işlenir", async () => {
  const c = await make(),
    person = await apply(c, "worker"),
    a = await person.accept();
  const at = stamp(-1);
  const exception = await c.lead.act("exception", a.id, {
    dir: "in",
    at,
    reason: "Kamera izni yok",
  });
  await c.lead.act("resolveException", exception.id, { approve: true }, 409);
  await c.hr.act("resolveException", exception.id, { approve: true });
  await c.hr.act("resolveException", exception.id, { approve: true }, 409);
  const event = (await person.worker.list("event")).find(
    (e) => e.parent === a.id,
  )!;
  assert.equal(event.data.at, Date.parse(at));
  assert.notEqual(event.data.at, Date.parse(String(event.created)));
});
