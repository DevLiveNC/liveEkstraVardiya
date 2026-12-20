import { readFile, stat } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { check, db, defaultPolicy, hash, settings, sign, tx } from "./core.ts";
import { concordeStagingDatabase } from "./config.ts";

const slug = "concorde";
const marker = () => sign("livestaff:concorde:isolated-local:v1");
const roles = z.enum(["admin", "hr", "lead", "gate"]);
const operator = z
  .object({
    role: roles,
    login: z.string().regex(/^[a-z0-9._-]{4,48}$/),
    password: z
      .string()
      .min(20)
      .max(128)
      .refine((value) => value === value.trim()),
    display: z.string().trim().min(2).max(50),
  })
  .strict();

export async function verifyConcordeBootstrap() {
  check(settings.concordeStaging, "Concorde özel test modu etkin değil.");
  const match = await db.query(
    `select 1 from ev_concorde_local b where b.marker=$1
      and current_database()=$2 and (select count(*) from sites)=1
      and (select count(*) from companies)=1
      and exists(select 1 from sites s where s.slug=$3 and s.id=b.site and s.zone='Asia/Nicosia')`,
    [marker(), concordeStagingDatabase, slug],
  );
  check(match.rowCount === 1, "Ayrık Concorde test veritabanı doğrulanamadı.");
}

export async function bootstrapConcorde(filename: string | undefined) {
  check(
    settings.concordeStaging,
    "Kurulum yalnız ayrık Concorde yerel test modunda açılır.",
  );
  check(
    filename && isAbsolute(filename),
    "Yetkili test hesapları dosyasının tam yolu gerekli.",
  );
  const info = await stat(filename);
  check(
    info.isFile() && info.size <= 16_384,
    "Yetkili test hesapları dosyası geçersiz.",
  );
  if (process.platform !== "win32")
    check(
      (info.mode & 0o077) === 0,
      "Test hesabı dosyası yalnız sahibince okunabilmeli.",
    );
  const operators = z
    .array(operator)
    .length(4)
    .parse(JSON.parse(await readFile(filename, "utf8")));
  check(
    new Set(operators.map((user) => user.role)).size === 4,
    "Dört rol için ayrı hesap gerekir.",
  );
  check(
    new Set(operators.map((user) => user.login)).size === 4,
    "Kullanıcı adları birbirinden farklı olmalı.",
  );
  check(
    new Set(operators.map((user) => user.password)).size === 4,
    "Her role farklı parola gerekir.",
  );
  const lock = await db.connect();
  let ownsLock = false;
  try {
    ownsLock = (
      await lock.query("select pg_try_advisory_lock(873631924) as acquired")
    ).rows[0].acquired;
    check(ownsLock, "Bu Concorde veritabanında kurulum zaten çalışıyor.");
    await provisionConcorde(operators);
  } finally {
    try {
      if (ownsLock) await lock.query("select pg_advisory_unlock(873631924)");
    } finally {
      lock.release();
    }
  }
}

async function provisionConcorde(operators: z.infer<typeof operator>[]) {
  const prior = await db.query(
    `select current_database()=$1 as expected,
      exists(select 1 from information_schema.tables where table_schema='public') as populated`,
    [concordeStagingDatabase],
  );
  check(
    prior.rows[0].expected && !prior.rows[0].populated,
    "Yalnız yeni ve boş Concorde veritabanı kurulabilir.",
  );
  // Delay loading migration module until the environment and empty DB are verified.
  const { migrate } = await import("./setup.ts");
  await migrate();
  await tx(async (q) => {
    const company = (
      await q.query("insert into companies(title) values($1) returning id", [
        "Concorde Luxury Resort · Özel test",
      ])
    ).rows[0].id;
    const site = (
      await q.query(
        `insert into sites(company,slug,name,zone,gate,policy,pilot_tier)
       values($1,$2,$3,'Asia/Nicosia',$4,$5,'pilot') returning id`,
        [
          company,
          slug,
          "Concorde Luxury Resort · Bafra",
          "Personel kapısı · Test",
          {
            ...defaultPolicy,
            brand: "Concorde Bafra",
            documents: true,
            compliance: true,
          },
        ],
      )
    ).rows[0].id;
    const dept = (
      await q.query(
        "insert into departments(site,label) values($1,'Banket') returning id",
        [site],
      )
    ).rows[0].id;
    for (const user of operators) {
      const account = (
        await q.query(
          "insert into accounts(login,secret) values($1,$2) returning id",
          [user.login, hash(user.password)],
        )
      ).rows[0].id;
      await q.query(
        "insert into members(site,dept,account,role,name) values($1,$2,$3,$4,$5)",
        [
          site,
          user.role === "lead" ? dept : null,
          account,
          user.role,
          user.display,
        ],
      );
    }
    await q.query(
      "create table ev_concorde_local(marker text primary key,site uuid not null unique references sites)",
    );
    await q.query("insert into ev_concorde_local(marker,site) values($1,$2)", [
      marker(),
      site,
    ]);
  });
  await verifyConcordeBootstrap();
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    await bootstrapConcorde(process.env.CONCORDE_STAGING_ACCOUNTS_FILE);
    console.log(
      "Ayrık Concorde test tesisi ve dört rol hazır. Parolalar gösterilmedi.",
    );
  } catch {
    // Config files can contain credentials. Do not dump validation details.
    console.error(
      "Concorde test kurulumu tamamlanamadı. Ayrık boş DB ve hesap dosyasını kontrol edin.",
    );
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}
