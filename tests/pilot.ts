import { test, after, afterEach, before, beforeEach } from "node:test";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { once } from "node:events";
import sharp from "sharp";
import type { Row, Body } from "../server/core.ts";
const schema = "pilot_test_" + randomBytes(8).toString("hex");
process.env.PGOPTIONS = "-c search_path=" + schema + ",public";
process.env.DEMO_PASSWORD = randomBytes(16).toString("hex");
const { db, minute, tx } = await import("../server/core.ts");
const { captureLocalOutbox } = await import("../server/communications.ts");
const { migrate, seed } = await import("../server/setup.ts");
const { application, jobs } = await import("../server/api.ts");
let now = Date.parse("2026-03-03T21:40:00Z");
let server: ReturnType<ReturnType<typeof application>["listen"]>;
let host: string;
beforeEach(async () => {
  // Each test exercises the real limiter with an independent loopback server.
  server = application(() => now).listen(0, "127.0.0.1");
  await once(server, "listening");
  host = "http://127.0.0.1:" + (server.address() as { port: number }).port;
});
afterEach(
  () =>
    new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    ),
);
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
  await db.query("drop schema " + schema + " cascade");
  await db.end();
});
async function session(
  alias: string,
  slug = "kiyi",
  register = false,
  role?: string,
) {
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
  await req("login", {
    login: slug + "." + alias,
    slug,
    password,
    ...(register ? { register, name: "TEST CALISAN" } : {}),
    role,
  });
  return {
    req,
    raw: (path: string) =>
      fetch(host + "/api/" + path, { headers: { cookie } }),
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
test("Başvuru detayında sahiplik, olay geçmişi, geri çekme ve süresi dolan teklif", async () => {
  const c = await make(),
    a = await apply(c),
    other = await session("reserve");
  const url = "application/" + a.app.id;
  await other.req(url, undefined, 404);
  await c.hr.req(url, undefined, 403);
  const detail = await a.worker.req(url);
  assert.equal(detail.state, "offered");
  assert.equal(detail.offers[0].rate, 45000);
  assert.ok(detail.history.some((h: Body) => h.action === "apply"));
  assert.ok(
    detail.history.every((h: Body) => !("actor" in h) && !("reason" in h)),
  );
  await a.worker.act("apply", c.shift.id, {}, 409);
  await other.act(
    "withdrawApplication",
    a.app.id,
    { reason: "Yetkisiz girişim" },
    404,
  );
  await a.worker.act("withdrawApplication", a.app.id, {
    reason: "Plan değişikliği",
  });
  const result = await a.worker.req(url);
  assert.equal(result.state, "withdrawn");
  assert.equal(result.offers[0].state, "withdrawn");
  assert.ok(
    result.history.some((h: Body) => h.action === "withdrawApplication"),
  );
  await a.accept(409);
  const later = await make(),
    expired = await apply(later, "third", "offer", stamp(1));
  now += 2 * minute;
  assert.equal(
    (await expired.worker.req("application/" + expired.app.id)).offers[0].state,
    "expired",
  );
  await expired.accept(409);
});
test("Kariyer erişimi başvuru ve izinle sınırlı; CV ve görsel kasası özel", async () => {
  const c = await make(),
    w = await session("third"),
    other = await session("hr", "ada");
  const a = await w.act("apply", c.shift.id);
  const fields = {
    bio: "TEST BİYOGRAFİ",
    experience: "TEST deneyim",
    education: "TEST eğitim",
    skills: ["Servis"],
    languages: ["Türkçe"],
    certificates: ["TEST sertifika"],
    preferences: "Gündüz",
    days: [3, 1, 1],
  };
  await c.hr.req("career/" + a.id, undefined, 404);
  await w.act("careerSave", undefined, {
    ...fields,
    visibility: "application",
  });
  const cv = await c.hr.req("career/" + a.id);
  assert.equal(cv.selfReported.bio, fields.bio);
  assert.deepEqual(cv.selfReported.days, [1, 3]);
  assert.deepEqual(cv.verified, []);
  assert.equal(cv.evaluations.length, 0);
  assert.equal((await c.hr.req("view?q=TEST%20BİYOGRAFİ")).total, 0);
  await other.req("career/" + a.id, undefined, 404);
  await c.hr.req("career-download", undefined, 403);
  const txt = await w.raw("career-download");
  assert.equal(txt.status, 200);
  assert.match(txt.headers.get("content-disposition") ?? "", /attachment/);
  assert.match(await txt.text(), /TEST BİYOGRAFİ/);
  const image = (
    await sharp({
      create: { width: 10, height: 10, channels: 3, background: "white" },
    })
      .png()
      .toBuffer()
  ).toString("base64");
  await w.act(
    "document",
    undefined,
    { title: "TEST profil", purpose: "avatar", image: "bad" },
    409,
  );
  await w.act(
    "document",
    undefined,
    { title: "TEST profil", purpose: "avatar", image: "A".repeat(2800001) },
    400,
  );
  const media = await w.act("document", undefined, {
    title: "TEST profil",
    purpose: "avatar",
    image,
  });
  const link = (await w.act("link", media.id)).link.slice(5);
  assert.equal((await w.raw(link)).status, 200);
  assert.equal((await c.hr.raw(link)).status, 404);
  await c.hr.act("link", media.id, {}, 404);
  assert.equal(
    (await c.hr.list("document")).some((r) => r.id === media.id),
    false,
  );
  await w.act("document", undefined, {
    title: "TEST yeni profil",
    purpose: "avatar",
    image,
  });
  assert.equal((await w.raw(link)).status, 404);
  assert.equal((await w.req("career")).media.length, 1);
  await w.act("careerSave", undefined, { ...fields, visibility: "private" });
  await c.hr.req("career/" + a.id, undefined, 404);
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
  assert.ok((await w.req("career")).verified.some((r: Body) => r.id === id));
  const evaluation = await c.hr.act("evaluateWorker", id, {
    score: 4,
    reason: "TEST servis değerlendirmesi",
  });
  await c.hr.act(
    "evaluateWorker",
    id,
    { score: 5, reason: "Tekrar değerlendirme" },
    409,
  );
  await people[1].w.act(
    "appealEvaluation",
    evaluation.id,
    { reason: "Başkasının kaydı" },
    404,
  );
  await w.act("appealEvaluation", evaluation.id, {
    reason: "Değerlendirmeyi tekrar inceleyin.",
  });
  await c.hr.act(
    "resolveEvaluation",
    evaluation.id,
    { approve: true, reason: "Kendi kaydını inceleyemez." },
    409,
  );
  const admin = await session("admin");
  await admin.act("member", undefined, {
    role: "hr",
    login: "kiyi.ikikinci",
    name: "TEST İK İKİ",
    newPassword: password,
    password,
  });
  const secondHr = await session("ikikinci");
  await secondHr.act("resolveEvaluation", evaluation.id, {
    approve: true,
    reason: "TEST itiraz kabul edildi.",
  });
  assert.equal((await w.req("career")).evaluations[0].state, "retracted");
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
  const employeePay = (await w.list("pay"))[0];
  const beforeApproval = await w.req("worker-earnings");
  assert.equal(
    beforeApproval.rows.find((r: Body) => r.id === employeePay.id).status,
    "pending",
  );
  assert.equal(beforeApproval.totals.paid, 0);
  await w.req("csv?type=receipt&id=" + employeePay.id, undefined, 409);
  await people[1].w.req(
    "csv?type=receipt&id=" + employeePay.id,
    undefined,
    404,
  );
  await c.hr.req("worker-earnings", undefined, 403);
  const sameRole = (
    await db.query(
      "insert into members(site,account,role,name) select m.site,m.account,'approve','TEST AYNI HESAP' from members m join sites s on s.id=m.site where s.slug='kiyi' and m.role='prepare' returning id",
    )
  ).rows[0];
  const same = await session("prepare", "kiyi", false, "approve");
  assert.ok(sameRole.id);
  await same.act("confirmPeriod", p.id, { password }, 403);
  await approve.act("confirmPeriod", p.id, { password });
  assert.equal(
    (await w.req("worker-earnings")).rows.find(
      (r: Body) => r.id === employeePay.id,
    ).status,
    "approved",
  );
  const batch = await prep.act("batch", p.id, { password });
  await prep.act("approveBatch", batch.id, { password }, 403);
  await approve.act("approveBatch", batch.id, { password });
  assert.equal((await w.list("transfer"))[0].state, "approved");
  await prep.act("send", batch.id, { password });
  assert.equal((await w.req("worker-earnings")).totals.paid, 0);
  assert.equal(
    (await w.req("worker-earnings")).rows.find(
      (r: Body) => r.id === employeePay.id,
    ).status,
    "pending",
  );
  const [head, ...rows] = (
    await prep.req("csv?type=result&id=" + batch.id)
  ).csv.split("\n");
  const goodRef = (await w.list("transfer"))[0].data.ref;
  const one = rows.find((line: string) => line.split(",")[2] === goodRef)!;
  const [two, three] = rows.filter(
    (line: string) => line.split(",")[2] !== goodRef,
  );
  const mismatch = three.split(",");
  mismatch[3] = String(Number(mismatch[3]) + 1);
  const badFile = [
    head,
    one,
    two.replace(",OK", ",FAIL"),
    mismatch.join(","),
  ].join("\n");
  for (let i = 0; i < 2; i++)
    await prep.act("reconcile", batch.id, { csv: badFile, password });
  assert.equal((await prep.list("result")).length, 3);
  const receipt = (await w.req("csv?type=receipt&id=" + employeePay.id)).csv;
  assert.match(receipt, /TEST,SIM-/);
  assert.doesNotMatch(receipt, /account|employer/);
  const earns = await w.req("worker-earnings");
  assert.ok(earns.totals.paid > 0);
  assert.equal(
    earns.rows.find((r: Body) => r.id === employeePay.id).status,
    "paid",
  );
  assert.equal(
    (await people[1].w.req("worker-earnings")).rows.some(
      (r: Body) => r.id === employeePay.id,
    ),
    false,
  );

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

test("İzinli pilot ilan listesi: arama, kararlı cursor ve tesis sınırı", async () => {
  const a = await make(),
    b = await make();
  const result = await fetch(host + "/api/portal/kiyi?limit=1&q=Gala");
  assert.equal(result.status, 200);
  const first = await result.json();
  assert.equal(first.shifts.length, 1);
  assert.equal(typeof first.next, "string");
  const next = await (
    await fetch(
      host +
        "/api/portal/kiyi?limit=1&q=Gala&after=" +
        encodeURIComponent(first.next),
    )
  ).json();
  assert.equal(next.shifts.length, 1);
  assert.notEqual(next.shifts[0].id, first.shifts[0].id);
  for (const { shift } of [a, b]) {
    const own = await (
      await fetch(host + "/api/portal/kiyi?listing=" + shift.id)
    ).json();
    assert.equal(own.shifts[0].id, shift.id);
    assert.ok(!("budget" in own.shifts[0].data));
    const other = await (
      await fetch(host + "/api/portal/tepe?listing=" + shift.id)
    ).json();
    assert.deepEqual(other.shifts, []);
  }
  assert.equal((await fetch(host + "/api/portal/kiyi?limit=999")).status, 400);
  assert.equal(
    (await fetch(host + "/api/portal/kiyi?after=bozuk")).status,
    400,
  );
});

test("Demo talebi yalnız sentetik kod kabul eder ve tekrar tek kayıt döndürür", async () => {
  const post = (body: object, guarded = true) =>
    fetch(host + "/api/demo", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(guarded ? { "x-pilot": "1" } : {}),
      },
      body: JSON.stringify(body),
    });
  const clean = {
    sampleName: "TEST TESIS 01",
    category: "hotel",
    facilityCount: 2,
  };
  assert.equal((await post(clean, false)).status, 403);
  assert.equal(
    (await post({ ...clean, sampleName: "Örnek kişi" })).status,
    400,
  );
  assert.equal(
    (await post({ ...clean, email: "demo@example.invalid" })).status,
    400,
  );
  const a = await post(clean),
    b = await post(clean);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.deepEqual(await a.json(), await b.json());
  assert.equal(
    (await db.query("select id from pilot_demo_requests")).rowCount,
    1,
  );
});

test("Çalışan tesisine özel onboarding: devam, sıra ve İK incelemesi", async () => {
  const w = await session("onboard", "kiyi", true);
  const hr = await session("hr");
  const other = await session("worker", "tepe");
  await hr.req("onboarding", undefined, 403);
  await w.act("saveOnboarding", undefined, { step: 1, fields: {} }, 409);
  await w.act(
    "saveOnboarding",
    undefined,
    {
      step: 0,
      fields: {
        region: "Gerçek açık adres",
        specialty: "Banket servisi",
        experience: "İlk vardiya",
      },
    },
    400,
  );
  const first = await w.act("saveOnboarding", undefined, {
    step: 0,
    fields: {
      region: "Lefkoşa",
      specialty: "Banket servisi",
      experience: "İlk vardiya",
    },
  });
  assert.equal(first.step, 1);
  const reopened = await session("onboard");
  assert.equal((await reopened.req("onboarding")).step, 1);
  assert.deepEqual((await other.req("onboarding")).data, {});
  await reopened.act("saveOnboarding", undefined, {
    step: 1,
    fields: {
      language: "Türkçe",
      availability: "Akşam",
      transport: "Servis tercih ederim",
    },
  });
  await reopened.act(
    "saveOnboarding",
    undefined,
    {
      step: 2,
      fields: { credential: "Örnek sertifika beyanı", consent: false },
    },
    400,
  );
  await reopened.act("saveOnboarding", undefined, {
    step: 2,
    fields: { credential: "Örnek sertifika beyanı", consent: true },
  });
  await reopened.act("saveOnboarding", undefined, { step: 3, fields: {} });
  assert.equal((await reopened.req("onboarding")).submitted, true);
  const [profile] = await reopened.list("profile");
  assert.equal(profile.state, "pending");
  assert.equal(profile.data.region, "Lefkoşa");
  assert.equal(profile.data.checks, false);
  assert.ok((await hr.list("profile")).some((r) => r.id === profile.id));
  assert.ok(!(await other.list("profile")).some((r) => r.id === profile.id));
  await reopened.act("saveOnboarding", undefined, { step: 3, fields: {} }, 409);
});

test("Kurtarma kodu yalnız çalışan için, tek kullanımlık ve tüm eski oturumları kapatır", async () => {
  const w = await session("recovery", "kiyi", true);
  const hr = await session("hr");
  await hr.act("makeRecovery", undefined, { password }, 403);
  await w.act("makeRecovery", undefined, { password: "yanlış" }, 403);
  const old = await session("recovery");
  const expired = await w.act("makeRecovery", undefined, { password });
  const fresh = await w.act("makeRecovery", undefined, { password });
  const next = randomBytes(18).toString("hex");
  await w.req(
    "recovery",
    { login: "kiyi.recovery", code: expired.code, password: next },
    403,
  );
  assert.equal(
    (
      await w.req("recovery", {
        login: "kiyi.recovery",
        code: fresh.code,
        password: next,
      })
    ).ok,
    true,
  );
  await old.req("view", undefined, 401);
  await w.req(
    "recovery",
    { login: "kiyi.recovery", code: fresh.code, password: next },
    403,
  );
  await w.req("login", { login: "kiyi.recovery", slug: "kiyi", password }, 401);
  await w.req("login", {
    login: "kiyi.recovery",
    slug: "kiyi",
    password: next,
  });
  assert.equal((await w.req("view")).user.role, "worker");
});

test("Oturumlu ilan araması ve favoriler çalışan ile tesis sınırları içinde kalır", async () => {
  const { shift, hr } = await make();
  const worker = await session("worker"),
    other = await session("reserve"),
    distant = await session("worker", "tepe");
  const query = await worker.req("worker-jobs?sort=rate&limit=1");
  assert.equal(query.shifts.length, 1);
  assert.match(query.next, /^-\d+:/);
  const next = await worker.req(
    "worker-jobs?sort=rate&limit=1&after=" + encodeURIComponent(query.next),
  );
  assert.notEqual(next.shifts[0]?.id, query.shifts[0].id);
  assert.deepEqual(
    (await worker.req("worker-jobs?listing=" + shift.id + "&meal=1")).shifts,
    [],
  );
  assert.deepEqual(
    (
      await worker.req(
        "worker-jobs?listing=" + shift.id + "&experience=experienced",
      )
    ).shifts,
    [],
  );
  await hr.req("worker-jobs", undefined, 403);
  const own = await worker.req("worker-jobs?listing=" + shift.id);
  assert.equal(own.shifts[0].id, shift.id);
  assert.equal(own.shifts[0].favorite, false);
  assert.deepEqual(
    (await distant.req("worker-jobs?listing=" + shift.id)).shifts,
    [],
  );
  await distant.act(
    "favoriteShift",
    undefined,
    { shift: shift.id, save: true },
    404,
  );
  assert.equal(
    (
      await worker.act("favoriteShift", undefined, {
        shift: shift.id,
        save: true,
      })
    ).favorite,
    true,
  );
  assert.equal(
    (
      await worker.act("favoriteShift", undefined, {
        shift: shift.id,
        save: true,
      })
    ).favorite,
    true,
  );
  assert.equal(
    (await worker.req("worker-jobs?favorite=1&q=Gala")).shifts[0].id,
    shift.id,
  );
  assert.deepEqual((await other.req("worker-jobs?favorite=1")).shifts, []);
  assert.deepEqual(
    (await worker.req("worker-jobs?listing=" + shift.id + "&min=900000"))
      .shifts,
    [],
  );
  assert.equal(
    (
      await worker.act("favoriteShift", undefined, {
        shift: shift.id,
        save: false,
      })
    ).favorite,
    false,
  );
  assert.deepEqual((await worker.req("worker-jobs?favorite=1")).shifts, []);
});

test("Otel paneli tarih, kayıt ve departman sayacı; rol ve tesis sınırı", async () => {
  now = Date.parse("2026-03-19T10:00:00Z");
  const c = await make(2);
  const wp = await apply(c);
  const assignment = await wp.accept();
  const content = await c.hr.req("hotel-overview");
  const shifts = (await c.hr.list("shift")).filter(
    (r) =>
      ["published", "full"].includes(r.state) &&
      new Date(r.data.start).toISOString().slice(0, 10) === "2026-03-19",
  );
  assert.equal(
    content.metrics.capacity,
    shifts.reduce((n, r) => n + r.data.capacity, 0),
  );
  assert.equal(content.metrics.confirmed, 1);
  assert.ok(content.metrics.plannedCost >= 90000);
  assert.equal(
    content.departments.reduce((n: number, r: Body) => n + r.confirmed, 0),
    1,
  );
  // Closing a listing stops applications, not the scheduled shift or actual staffing plan.
  const scheduled = shifts.find((r) => r.id === c.shift.id);
  const confirmedRow = (await c.hr.list("assignment")).find(
    (r) => r.id === assignment.id,
  );
  assert.ok(scheduled);
  assert.equal(confirmedRow?.parent, scheduled.id);
  await c.hr.act("closeShift", scheduled.id);
  const closed = await c.hr.req("hotel-overview");
  assert.equal(closed.metrics.capacity, content.metrics.capacity);
  assert.equal(closed.metrics.confirmed, content.metrics.confirmed);
  assert.equal(closed.metrics.plannedCost, content.metrics.plannedCost);
  assert.equal(
    closed.departments.reduce((n: number, r: Body) => n + r.confirmed, 0),
    1,
  );
  const lead = await c.lead.req("hotel-overview");
  assert.equal(lead.departments.length, 1);
  assert.equal("plannedCost" in lead.metrics, false);
  assert.equal("applicants" in lead.metrics, false);
  const admin = await (await session("admin")).req("hotel-overview");
  assert.equal(admin.metrics.confirmed, 1);
  assert.equal("plannedCost" in admin.metrics, false);
  const past = await c.hr.req("hotel-overview?from=2026-01-01&to=2026-01-02");
  assert.equal(past.metrics.shifts, 0);
  assert.equal("onsite" in past.metrics, false);
  await c.hr.req(
    "hotel-overview?from=2026-01-01&to=2026-07-01",
    undefined,
    400,
  );
  const other = await session("hr", "ada");
  await other.req(
    "hotel-overview?department=" + lead.departments[0].id,
    undefined,
    404,
  );
  assert.equal((await other.req("hotel-overview")).metrics.confirmed, 0);
  await (await session("worker")).req("hotel-overview", undefined, 403);
  await (await session("prepare")).req("hotel-overview", undefined, 403);
  await c.hr.act("cancel", assignment.id, {
    reason: "Test rezervasyonunu temizle",
  });
});

test("İK havuzu not gizliliği, izinli vardiya daveti, karma toplu sonuç ve belge kontrolü", async () => {
  now = Date.parse("2026-03-20T10:00:00Z");
  const ctx = await make(3),
    worker = await session("worker"),
    reserve = await session("reserve"),
    denied = await session("third");
  const [p, q] = [
    (await worker.list("profile"))[0],
    (await reserve.list("profile"))[0],
  ];
  const other = await session("hr", "ada");
  await (await session("lead")).req("hr-pool", undefined, 403);
  await (await session("gate")).req("hr-pool", undefined, 403);
  await worker.req("hr-pool", undefined, 403);
  await other.act(
    "talentEdit",
    p.id,
    { favorite: true, group: "TEST İK Grubu", note: "TEST özel not" },
    404,
  );
  await ctx.hr.act("talentEdit", p.id, {
    favorite: true,
    group: "TEST İK Grubu",
    note: "TEST özel not",
  });
  const found = await ctx.hr.req(
    "hr-pool?view=favorite&group=" + encodeURIComponent("TEST İK Grubu"),
  );
  assert.equal(found.total, 1);
  assert.equal(found.rows[0].note, "TEST özel not");
  assert.doesNotMatch(
    JSON.stringify(await worker.req("view")),
    /TEST özel not/,
  );
  assert.equal((await other.req("hr-pool?view=favorite")).total, 0);
  await ctx.hr.act("inviteWorker", p.id, { shift: ctx.shift.id }, 409);
  await worker.act("careerSave", undefined, {
    bio: "TEST",
    experience: "",
    education: "",
    skills: [],
    languages: [],
    certificates: [],
    preferences: "",
    days: [],
    visibility: "private",
    invites: true,
  });
  assert.equal((await ctx.hr.req("hr-pool?view=invite")).total, 1);
  await other.act("inviteWorker", p.id, { shift: ctx.shift.id }, 404);
  // Bulk invitation reuses the ordinary invitation checks: one consented
  // candidate, one candidate without opt-in, repeated candidate deduplication.
  await other.act(
    "bulkInvite",
    undefined,
    { ids: [p.id], shift: ctx.shift.id },
    404,
  );
  await worker.act(
    "bulkInvite",
    undefined,
    { ids: [p.id], shift: ctx.shift.id },
    403,
  );
  const calls = await ctx.hr.act("bulkInvite", undefined, {
    ids: [p.id, q.id, p.id],
    shift: ctx.shift.id,
  });
  assert.equal(calls.results.length, 2);
  assert.deepEqual(
    calls.results.map((r: Body) => Boolean(r.ok)),
    [true, false],
  );
  assert.match(calls.results[1].error, /izin vermiyor/);
  const invite = { id: calls.results[0].invitation };
  const duplicate = await ctx.hr.act("bulkInvite", undefined, {
    ids: [p.id],
    shift: ctx.shift.id,
  });
  assert.equal(Boolean(duplicate.results[0].ok), false);
  assert.match(duplicate.results[0].error, /zaten davet edilmiş/);
  await ctx.hr.act("inviteWorker", p.id, { shift: ctx.shift.id }, 409);
  assert.equal((await worker.list("invitation"))[0].id, invite.id);
  assert.equal((await denied.list("invitation")).length, 0);
  await reserve.act("respondInvite", invite.id, { accept: true }, 404);
  await worker.act("respondInvite", invite.id, { accept: true });
  const own = (await worker.list("application")).find(
    (r) => r.parent === ctx.shift.id,
  )!;
  assert.equal(own.state, "pending");
  assert.equal(
    (await worker.list("assignment")).filter((a) => a.parent === ctx.shift.id)
      .length,
    0,
  );
  const res = await reserve.act("apply", ctx.shift.id);
  const batch = await ctx.hr.act("bulk", undefined, {
    ids: [own.id, res.id, own.id, q.id],
    decision: "offer",
  });
  assert.deepEqual(
    batch.results.map((r: Body) => Boolean(r.ok)),
    [true, true, false, false],
  );
  assert.match(batch.results[2].error, /durumu değişti/);
  assert.equal(
    (await worker.list("offer")).filter((r) => r.parent === own.id).length,
    1,
  );
  assert.equal(
    (await worker.list("offer")).find((r) => r.parent === own.id)!.data.terms
      .budget,
    undefined,
  );
  const png = (
    await sharp({
      create: { width: 10, height: 10, channels: 3, background: "white" },
    })
      .png()
      .toBuffer()
  ).toString("base64");
  const doc = await worker.act("document", undefined, {
    title: "TEST sertifika",
    until: stamp(400),
    image: png,
  });
  await other.act("reviewDoc", doc.id, { approve: true }, 404);
  await ctx.hr.act("reviewDoc", doc.id, { approve: true });
  assert.equal(
    (await worker.list("document")).find((r) => r.id === doc.id)!.state,
    "approved",
  );
});

test("Gece vardiyası, toplu tekrar, yayın önizlemesi ve tarih değişikliği sürümü", async () => {
  now = Date.parse("2026-03-21T12:00:00Z");
  const lead = await session("lead"),
    hr = await session("hr"),
    outside = await session("hr", "ada");
  const plan = await lead.act("planRequest", undefined, {
    positions: [
      { title: "TEST gece", capacity: 3, rate: 42000, mode: "shift" },
      { title: "TEST gece servis", capacity: 1, rate: 32000, mode: "shift" },
    ],
    budget: 225000,
    venue: "TEST gece salonu",
    dress: "Test",
    shuttle: "Yok",
    meeting: "Test kapısı",
    terms: "TEST",
    break: 25,
    start: "2026-03-21T22:00:00",
    end: "2026-03-22T04:00:00",
    deadline: "2026-03-21T21:00:00",
    repeat: 2,
    interval: 7,
  });
  assert.equal(plan.requests.length, 2);
  const a = await hr.req("publication-preview/" + plan.requests[0]),
    b = await hr.req("publication-preview/" + plan.requests[1]);
  assert.equal(a.positions.length, 2);
  assert.equal(a.forecast, 158000);
  assert.equal(a.ready, true);
  assert.equal(a.positions[0].end - a.positions[0].start, 360 * minute);
  assert.equal(
    b.positions[0].start - a.positions[0].start,
    7 * 24 * 60 * minute,
  );
  await outside.req("publication-preview/" + plan.requests[0], undefined, 404);
  await outside.act(
    "planRequest",
    undefined,
    { template: plan.requests[0] },
    404,
  );
  await lead.act("planRequest", undefined, {
    template: plan.requests[0],
    start: "2026-04-04T22:00:00",
    end: "2026-04-05T05:00:00",
    deadline: "2026-04-04T21:00:00",
    repeat: 2,
    interval: 1,
  });
  await lead.act("submit", plan.requests[0]);
  await hr.act("publish", plan.requests[0]);
  const sid = a.positions[0].id;
  const w = await session("worker"),
    app = await w.act("apply", sid);
  await hr.act("decide", app.id, { decision: "offer" });
  const offer = (await w.list("offer")).find((r) => r.parent === app.id)!;
  await w.act("respond", offer.id, { accept: true });
  await hr.act("editShift", sid, {
    start: "2026-03-21T23:00:00",
    end: "2026-03-22T05:00:00",
    reason: "TEST tarih değişikliği",
    expectedRevision: 0,
  });
  await hr.act(
    "editShift",
    sid,
    {
      start: "2026-03-22T01:00:00",
      end: "2026-03-22T07:00:00",
      reason: "TEST eski sekme",
      expectedRevision: 0,
    },
    409,
  );
  assert.equal(
    (await hr.list("shift")).find((r) => r.id === sid)!.data.revision,
    1,
  );
  assert.equal(
    (await w.list("offer")).filter(
      (r) => r.parent === app.id && r.state === "sent",
    ).length,
    1,
  );
  assert.ok(
    (await w.list("notice")).some((r) =>
      r.data.message.includes("TEST tarih değişikliği"),
    ),
  );
});

test("İmzalı QR mola zinciri, yanlış çalışan ve kapı rolünde işlem reddi", async () => {
  now = Date.parse("2026-03-22T12:00:00Z");
  const ctx = await make(),
    applied = await apply(ctx),
    w = applied.worker,
    a = await applied.accept(),
    gate = await session("gate"),
    stranger = await session("reserve");
  const id = a.id;
  const token = async () => (await gate.req("kiosk")).code;
  const first = await token();
  await gate.act("scan", id, { dir: "in", code: first }, 403);
  await stranger.act("scan", id, { dir: "in", code: first }, 404);
  await w.act("scan", id, { dir: "in", code: first + "x" }, 409);
  await w.act("scan", id, { dir: "breakStart", code: first }, 409);
  await w.act("scan", id, { dir: "in", code: first });
  await w.act("scan", id, { dir: "breakEnd", code: first }, 409);
  now += 15 * minute;
  await w.act("scan", id, { dir: "breakStart", code: first }, 409);
  const started = await w.act("scan", id, {
    dir: "breakStart",
    code: await token(),
  });
  now += 10 * minute;
  await w.act("scan", id, { dir: "out", code: await token() }, 409);
  assert.equal(
    (await w.act("scan", id, { dir: "breakStart", code: await token() })).id,
    started.id,
  );
  await w.act("scan", id, { dir: "breakEnd", code: await token() });
  now += 40 * minute;
  await w.act("scan", id, { dir: "out", code: await token() });
  const sheet = (await w.list("sheet")).find((r) => r.parent === id)!;
  assert.equal(sheet.data.pause, 10);
  assert.equal(sheet.data.payable, 55);
  assert.equal(sheet.data.breakSource, "qr");
  assert.equal(
    (await w.list("event")).filter((r) => r.parent === id).length,
    4,
  );
  await ctx.lead.act("approveSheet", sheet.id, {
    reason: "TEST mola kontrolü",
  });
  assert.equal(
    (await w.list("sheet")).find((r) => r.id === sheet.id)!.state,
    "approved",
  );
});

test("Sohbet katılımcı izolasyonu, okunmamış ve idempotent retry; duyuru tercihi", async () => {
  now = Date.parse("2026-03-23T12:00:00Z");
  const ctx = await make(),
    enrolled = await apply(ctx),
    w = enrolled.worker;
  const outsider = await session("reserve"),
    otherHr = await session("ikikinci"),
    away = await session("hr", "ada");
  const gate = await session("gate");
  const open = await ctx.hr.act("chatOpen", enrolled.app.id);
  assert.equal((await w.act("chatOpen", enrolled.app.id)).id, open.id);
  await outsider.req("conversation/" + open.id, undefined, 404);
  await otherHr.req("conversation/" + open.id, undefined, 404);
  await away.req("conversation/" + open.id, undefined, 404);
  await gate.req("conversations", undefined, 403);
  await ctx.lead.act("chatOpen", enrolled.app.id, {}, 404);
  const nonce = (await import("node:crypto")).randomUUID();
  const first = await ctx.hr.act("chatSend", open.id, {
    nonce,
    body: "TEST sessiz görüşme",
  });
  assert.equal(
    (
      await ctx.hr.act("chatSend", open.id, {
        nonce,
        body: "TEST sessiz görüşme",
      })
    ).id,
    first.id,
  );
  await ctx.hr.act(
    "chatSend",
    open.id,
    { nonce, body: "TEST değiştirilmiş" },
    409,
  );
  await outsider.act("chatRead", open.id, { through: first.id }, 404);
  const rows = (
    await w.req("conversations?q=" + encodeURIComponent("sessiz görüşme"))
  ).rows;
  assert.equal(rows[0].unread, 1);
  assert.equal((await w.req("conversation/" + open.id)).rows.length, 1);
  await w.act("chatRead", open.id, { through: first.id });
  assert.equal((await w.req("conversations")).rows[0].unread, 0);
  assert.equal(
    (await ctx.hr.req("conversation/" + open.id)).rows[0].seen,
    true,
  );
  await outsider.act("notifyPrefs", undefined, { announcements: false });
  const newNote = {
    nonce: (await import("node:crypto")).randomUUID(),
    body: "TEST yerel tesis duyurusu",
  };
  await ctx.hr.act("announcement", undefined, newNote);
  await ctx.hr.act("announcement", undefined, newNote);
  const received = (await w.list("notice")).filter((r) =>
    r.data.message.endsWith(newNote.body),
  );
  assert.equal(received.length, 1);
  assert.equal(
    (await outsider.list("notice")).filter((r) =>
      r.data.message.endsWith(newNote.body),
    ).length,
    0,
  );
  await outsider.act("noticeRead", received[0].id, {}, 404);
  await w.act("noticeRead", received[0].id);
  assert.equal(
    (await w.list("notice")).find((r) => r.id === received[0].id)!.state,
    "read",
  );
  const site = (await db.query("select id from sites where slug='kiyi'"))
    .rows[0].id;
  await tx((q) =>
    captureLocalOutbox(q, site, now, async () => {
      throw Error("TEST local adapter offline");
    }),
  );
  const failed = (
    await db.query("select * from outbox where message=$1", [received[0].id])
  ).rows[0];
  assert.equal(failed.failures, 1);
  assert.equal(failed.captured, null);
  await tx((q) => captureLocalOutbox(q, site, now + 16000));
  await tx((q) => captureLocalOutbox(q, site, now + 32000));
  assert.equal(
    (
      await db.query(
        "select count(*)::int as n from staff_delivery_receipts where message=$1",
        [received[0].id],
      )
    ).rows[0].n,
    1,
  );
  const confirm = await enrolled.accept();
  await ctx.lead.act("chatOpen", confirm.id);
  const support = await w.act("chatOpen");
  assert.notEqual(support.id, open.id);
});

test("Açıklanabilir öneri verisi, düşük güven, rol kapsamı ve kapatma", async () => {
  now = Date.parse("2026-03-24T11:00:00Z");
  const ctx = await make(),
    applied = await apply(ctx),
    w = applied.worker,
    workerBefore = await w.list("assignment");
  const candidate = await w.req("suggestions");
  assert.equal(candidate.enabled, true);
  const known = candidate.rows.find((r: Body) => r.id === ctx.shift.id);
  assert.equal(known.confidence, "insufficient");
  assert.equal(known.application, "offered");
  const p = {
    bio: "TEST",
    experience: "",
    education: "",
    skills: ["Gala"],
    languages: [],
    certificates: [],
    preferences: "",
    days: [2],
    visibility: "application",
  };
  await w.act("careerSave", undefined, p);
  const enough = (await w.req("suggestions")).rows.find(
    (r: Body) => r.id === ctx.shift.id,
  );
  assert.equal(enough.score, 6);
  assert.ok(enough.reasons.some((r: string) => r.includes("müsaitlik")));
  const talent = await ctx.hr.req("suggestions?shift=" + ctx.shift.id);
  assert.equal(talent.rows[0].score, 6);
  assert.ok(
    talent.openings.find((r: Body) => r.id === ctx.shift.id).estimate > 0,
  );
  assert.equal(
    "estimate" in
      (await ctx.lead.req("suggestions?shift=" + ctx.shift.id)).openings.find(
        (r: Body) => r.id === ctx.shift.id,
      ),
    false,
  );
  assert.equal(
    (await ctx.lead.req("suggestions?shift=" + ctx.shift.id)).rows.length,
    0,
  );
  await (
    await session("hr", "ada")
  ).req("suggestions?shift=" + ctx.shift.id, undefined, 404);
  await (await session("prepare")).req("suggestions", undefined, 403);
  assert.deepEqual(await w.list("assignment"), workerBefore);
  const admin = await session("admin");
  const flags = (await admin.req("view")).site.policy;
  await admin.act("policy", undefined, { ...flags, recommendations: false });
  assert.equal((await w.req("suggestions")).enabled, false);
  assert.equal(
    (await ctx.hr.req("suggestions?shift=" + ctx.shift.id)).rows.length,
    0,
  );
});

test("Platform yalnız toplu metrik; ortaklık sınırı, reauth, kota, duyuru ve pilot başvurusu", async () => {
  now = Date.parse("2026-03-26T11:00:00Z");
  const platform = await session("platform"),
    admin = await session("admin"),
    w = await session("worker"),
    away = await session("worker", "ada");
  const overview = await platform.req("platform-overview");
  assert.ok(overview.counts.sites >= 3);
  assert.equal(typeof overview.counts.deliveryPending, "number");
  assert.equal(typeof overview.counts.deliveryExhausted, "number");
  assert.equal(overview.health.delivery, "local-only");
  assert.equal(overview.health.external, false);
  assert.doesNotMatch(
    JSON.stringify(overview),
    /cipher|payroll|masked|@|TEST geri yükleme/,
  );
  await admin.req("platform-overview", undefined, 403);
  await w.req("platform-overview", undefined, 403);
  const own = overview.sites.find((r: Body) => r.slug === "kiyi");
  const demo = await w.req("demo", {
    sampleName: "TEST TESIS 77",
    category: "hotel",
    facilityCount: 1,
  });
  await admin.act("platformReview", demo.reference, { password }, 403);
  await platform.act("platformReview", demo.reference, { password });
  assert.ok(
    (await platform.req("platform-overview")).requests.find(
      (r: Body) => r.id === demo.reference,
    ).reviewed,
  );
  await platform.act(
    "platformTier",
    own.id,
    { tier: "starter", password: "invalid" },
    403,
  );
  await platform.act("platformTier", own.id, { tier: "starter", password });
  await admin.act(
    "openSite",
    undefined,
    { slug: "test-kota", name: "TEST kota", password },
    409,
  );
  await platform.act("platformBulletin", undefined, {
    site: own.id,
    body: "TEST sadece Kıyı sistem duyurusu",
    days: 1,
    password,
  });
  assert.ok(
    (await w.req("view")).bulletins.some((r: Body) =>
      r.body.includes("sadece Kıyı"),
    ),
  );
  assert.equal((await away.req("view")).bulletins.length, 0);
  const created = await platform.act("openSite", undefined, {
    slug: "test-platform",
    name: "TEST Platform",
    company: "TEST Şirket",
    newPassword: password,
    password,
  });
  assert.ok(
    (await platform.req("platform-overview")).sites.some(
      (r: Body) => r.id === created.id,
    ),
  );
  const owner = await session("admin", "test-platform");
  await owner.act("department", undefined, { label: "TEST mutfak" });
  const found = await owner.req("view");
  assert.ok(found.depts.some((r: Body) => r.label === "TEST mutfak"));
  assert.equal(
    (await admin.req("view")).depts.some(
      (r: Body) => r.label === "TEST mutfak",
    ),
    false,
  );
  await w.req("logout", {});
  await w.req("worker-earnings", undefined, 401);
});
