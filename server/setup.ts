import {
  settings,
  db,
  hash,
  tx,
  defaultPolicy,
  Scope,
  seal,
  minute,
} from "./core.ts";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export async function migrate() {
  if (settings.preview) throw Error("Kurulum dağıtım sırasında yapılamaz.");
  for (const name of [
    "001.sql",
    "002.sql",
    "003.sql",
    "004.sql",
    "005.sql",
    "006.sql",
    "007.sql",
    "008.sql",
    "009.sql",
    "010.sql",
  ])
    await db.query(readFileSync("db/" + name, "utf8"));
}
export async function seed(now = Date.now()) {
  if (settings.preview || settings.concordeStaging)
    throw Error("Korumalı ortamda varsayılan demo kayıtları oluşturulmaz.");
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 12)
    throw Error("Özgün yerel demo parolası gerekli.");
  await tx(async (q) => {
    if ((await q.query("select 1 from companies limit 1")).rowCount) return;
    const companies = (
      await q.query(
        "insert into companies(title) values ('Kıyı Konaklama'),('Ada Konaklama') returning id",
      )
    ).rows;
    for (const [i, slug] of ["kiyi", "tepe", "ada"].entries()) {
      const site = (
        await q.query(
          "insert into sites(company,slug,name,policy) values($1,$2,$3,$4) returning *",
          [
            companies[i === 2 ? 1 : 0].id,
            slug,
            ["Kıyı Grand", "Tepe Suites", "Ada Hotel"][i],
            {
              ...defaultPolicy,
              recommendations: true,
              brand: ["Kıyı", "Tepe", "Ada"][i],
            },
          ],
        )
      ).rows[0];
      const dept = (
        await q.query(
          "insert into departments(site,label) values($1,'Banket'),($1,'Mutfak') returning *",
          [site.id],
        )
      ).rows[0];
      const actors = [];
      for (const alias of [
        "hr",
        "lead",
        "gate",
        "prepare",
        "approve",
        "worker",
        "reserve",
        "third",
        "admin",
        ...(!i ? ["platform"] : []),
      ]) {
        const role = ["reserve", "third"].includes(alias) ? "worker" : alias;
        const account = (
          await q.query(
            "insert into accounts(login,secret) values($1,$2) returning id",
            [slug + "." + alias, hash(password)],
          )
        ).rows[0];
        const name =
          role === "worker"
            ? (
                {
                  worker: "Deniz A.",
                  reserve: "Ekin B.",
                  third: "Duru C.",
                } as Record<string, string>
              )[alias]
            : alias;
        actors.push(
          (
            await q.query(
              "insert into members(site,dept,role,account,name) values($1,$2,$3,$4,$5) returning *",
              [
                site.id,
                role === "lead" ? dept.id : null,
                role,
                account.id,
                name,
              ],
            )
          ).rows[0],
        );
      }
      const s = await Scope.load(q, actors[0], now);
      for (const worker of actors.filter((a) => a.role === "worker")) {
        s.add(
          "profile",
          "approved",
          {
            name: worker.name,
            experience: "Banket servisi · 2 sezon",
            contact: "demo@example.invalid",
            skills: "Servis, karşılama",
            availability: "Akşam",
            checks: true,
          },
          undefined,
          worker.id,
        );
        const bank =
          "TEST" + worker.id.replaceAll("-", "").slice(0, 12).toUpperCase();
        s.add(
          "bank",
          "approved",
          { masked: "TEST •••• " + bank.slice(-4), cipher: seal(bank) },
          undefined,
          worker.id,
        );
      }
      s.add("rule", "active", {
        since: 0,
        overtime: 0,
        night: 0,
        holiday: 0,
        addition: 0,
        dates: [],
        version: 1,
      });
      for (const [index, title] of [
        "Gala servisi",
        "Kahve molası",
        "Düğün servisi",
        "Karşılama",
      ].entries()) {
        const req = s.add(
          "request",
          index === 0 ? "pending" : "published",
          {
            budget: 1600000,
            venue: index === 1 ? "Mavi Fuaye" : "Mercan Salonu",
          },
          undefined,
          null,
          dept.id,
        );
        const start =
          Math.floor(now / minute) * minute +
          ((index === 0 ? 0 : 1440 * index) + 60) * minute;
        s.add(
          "shift",
          req.state,
          {
            title,
            capacity: [3, 4, 8, 2][index],
            start,
            end: start + (index === 0 ? 60 : 360) * minute,
            deadline: start - 1,
            rate: 180000,
            currency: "TRY",
            mode: "shift",
            break: 0,
            venue: req.data.venue,
            dress: "Beyaz gömlek, siyah pantolon",
            shuttle: "Personel servisi",
            meeting: "Personel kapısı",
            terms: "Değişiklik olduğunda İK’ya haber verin.",
            document: "",
          },
          req,
        );
      }
      await s.flush();
    }
  });
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    if (process.argv.includes("--seed")) await seed();
    else await migrate();
    console.log("Hazır.");
  } finally {
    await db.end();
  }
}
