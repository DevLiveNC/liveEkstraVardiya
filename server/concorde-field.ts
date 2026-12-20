import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import pg, { type PoolClient } from "pg";
import QRCode from "qrcode";

const DB = "livestaff_concorde_field";
const COOKIE = "concorde_field_v1";
const SCHEMA = "concorde_field";
const TTL = 4 * 60 * 60 * 1000;
const fields = {
  department: ["banket", "mutfak", "kat", "etkinlik"],
  experience: ["baslangic", "bir-sezon", "iki-sezon"],
  availability: ["gunduz", "aksam", "esnek"],
} as const;
type Actor = "candidate" | "hr" | "gate";
type Session = {
  id: string;
  actor: Actor;
  candidate: string | null;
  station: 1 | 2 | null;
};
type Application = {
  id: string;
  job: number;
  phase: number;
  in_station: 1 | 2 | null;
  out_station: 1 | 2 | null;
};
type Body = Record<string, unknown>;
class Fault extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function requireValue(
  value: unknown,
  status: number,
  message: string,
): asserts value {
  if (!value) throw new Fault(status, message);
}
function equal(left: string, right: string) {
  const x = Buffer.from(left),
    y = Buffer.from(right);
  return x.length === y.length && timingSafeEqual(x, y);
}
const uuid = (value: unknown) =>
  typeof value === "string" &&
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const hex64 = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
const codeHash = (secret: string, text: string) =>
  createHmac("sha256", Buffer.from(secret, "hex"))
    .update(text)
    .digest("base64url");
const stem = (secret: string, token: string) =>
  codeHash(secret, "session:" + token);
let pool: pg.Pool | undefined;
function database() {
  const raw = process.env.CONCORDE_FIELD_DATABASE_URL;
  const secret = process.env.CONCORDE_FIELD_SECRET;
  const staff = process.env.CONCORDE_FIELD_STAFF_KEY;
  requireValue(
    process.env.CONCORDE_FIELD_MODE === "1" &&
      raw &&
      hex64(secret) &&
      hex64(staff) &&
      !equal(secret, staff),
    503,
    "Ayrık saha ortamı yapılandırılmamış.",
  );
  if (!pool) {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new Fault(503, "Ayrık saha veritabanı ayarı doğrulanamadı.");
    }
    const local =
      process.env.VERCEL !== "1" &&
      ["127.0.0.1", "localhost"].includes(url.hostname);
    const remote =
      url.hostname.endsWith(".neon.tech") &&
      url.hostname.split(".")[0].endsWith("-pooler");
    requireValue(
      ["postgresql:", "postgres:"].includes(url.protocol) &&
        url.pathname === "/" + DB &&
        url.username &&
        url.password &&
        !url.hash &&
        (local
          ? !url.search
          : remote &&
            ["require", "verify-full"].includes(
              url.searchParams.get("sslmode") ?? "",
            ) &&
            [...url.searchParams.keys()].every((k) =>
              ["sslmode", "channel_binding"].includes(k),
            )),
      503,
      "Ayrık saha veritabanı ayarı doğrulanamadı.",
    );
    pool = new pg.Pool({
      host: url.hostname,
      port: Number(url.port || 5432),
      database: DB,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      ...(local
        ? {}
        : { ssl: { rejectUnauthorized: true }, enableChannelBinding: true }),
      max: 4,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 6000,
      query_timeout: 12000,
      allowExitOnIdle: true,
    });
    pool.on("error", () =>
      console.error("Synthetic field database connection interrupted."),
    );
  }
  return { pool, secret, staff };
}
export async function closeConcordeFieldTestPool() {
  await pool?.end();
  pool = undefined;
}
function jsonBody(req: IncomingMessage): Promise<Body> {
  return (async () => {
    requireValue(
      /^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? ""),
      415,
      "Demo isteği JSON olmalı.",
    );
    const buffers: Buffer[] = [];
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += Buffer.byteLength(chunk);
      requireValue(size <= 2048, 413, "Demo isteği çok büyük.");
      buffers.push(Buffer.from(chunk));
    }
    let body: Body;
    try {
      body = JSON.parse(Buffer.concat(buffers).toString());
    } catch {
      throw new Fault(400, "Demo isteğini kontrol edin.");
    }
    requireValue(
      body && typeof body === "object" && !Array.isArray(body),
      400,
      "Demo isteğini kontrol edin.",
    );
    return body;
  })();
}
const originCheck = (req: IncomingMessage) => {
  const host = req.headers.host ?? "",
    secure = process.env.VERCEL === "1";
  requireValue(
    /^[a-z0-9.-]+(?::\d+)?$/i.test(host) &&
      req.headers.origin === (secure ? "https://" : "http://") + host &&
      req.headers["x-livestaff-demo"] === "1" &&
      req.headers["sec-fetch-site"] !== "cross-site",
    403,
    "İşlem yalnız örnek saha sayfasından yapılabilir.",
  );
};
function only(b: Body, keys: string[] = []) {
  requireValue(
    Object.keys(b).every((k) => ["action", "sequence", ...keys].includes(k)),
    400,
    "Bu ortam kişisel bilgi kabul etmez.",
  );
}
function setCookie(res: ServerResponse, token: string, age: number) {
  res.setHeader(
    "Set-Cookie",
    COOKIE +
      "=" +
      token +
      "; Path=/concorde-demo-api; HttpOnly; SameSite=Strict; Max-Age=" +
      age +
      (process.env.VERCEL === "1" ? "; Secure" : ""),
  );
}
function getToken(req: IncomingMessage) {
  return req.headers.cookie?.match(
    /(?:^|;\s*)concorde_field_v1=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
}
async function context(q: PoolClient, hashValue: string | undefined) {
  if (!hashValue) return null;
  const { rows } = await q.query<Session>(
    `select id,actor,candidate,station from ${SCHEMA}.sessions
     where token_hash=$1 and expires>now()`,
    [hashValue],
  );
  return rows[0] ?? null;
}
async function addSession(
  q: PoolClient,
  secret: string,
  actor: Actor,
  candidate?: string,
  station?: number,
) {
  const raw = randomBytes(32).toString("hex");
  await q.query(
    `insert into ${SCHEMA}.sessions(token_hash,actor,candidate,station,expires)
     values($1,$2,$3,$4,now()+interval '4 hours')`,
    [stem(secret, raw), actor, candidate ?? null, station ?? null],
  );
  return raw;
}
async function sessionState(q: PoolClient, s: Session | null) {
  const jobs = (
    await q.query(
      `select j.id,j.role,j.slot,j.seats,j.closed,coalesce(a.phase,0)::int as phase
     from ${SCHEMA}.jobs j
     left join ${SCHEMA}.applications a on a.job=j.id and a.candidate=$1
     where not j.closed or $2::boolean
     order by j.id desc limit 24`,
      [s?.candidate ?? null, s?.actor === "hr"],
    )
  ).rows;
  const profile =
    s?.actor === "candidate"
      ? (
          await q.query(
            `select login,department,experience,availability from ${SCHEMA}.candidates where id=$1`,
            [s.candidate],
          )
        ).rows[0]
      : null;
  const applications =
    s?.actor === "hr"
      ? (
          await q.query(
            `select j.id,j.role,j.slot,j.seats,j.closed,a.id as application,a.phase,
      c.login as applicant,c.department,c.experience,c.availability,a.in_station,a.out_station
     from ${SCHEMA}.applications a
     join ${SCHEMA}.jobs j on j.id=a.job join ${SCHEMA}.candidates c on c.id=a.candidate
     order by a.created,a.id limit 500`,
          )
        ).rows
      : [];
  return {
    field: true,
    actor: s?.actor ?? null,
    station: s?.station ?? null,
    sequence: 0,
    display:
      s?.actor === "hr"
        ? "Test Yetkilisi"
        : s?.actor === "gate"
          ? "Test Kapı Görevlisi · " + s.station
          : (profile?.login ?? null),
    profile: profile?.department
      ? {
          department: profile.department,
          experience: profile.experience,
          availability: profile.availability,
        }
      : null,
    registered: Boolean(profile),
    jobs,
    applications,
  };
}
async function authenticate(
  q: PoolClient,
  s: Session | null,
  b: Body,
  secret: string,
  staff: string,
  hashValue?: string,
) {
  if (b.action === "logout") {
    only(b);
    if (hashValue)
      await q.query(`delete from ${SCHEMA}.sessions where token_hash=$1`, [
        hashValue,
      ]);
    return { token: "", receipt: {} };
  }
  if (b.action === "register") {
    only(b);
    requireValue(
      !s || s.actor !== "candidate",
      409,
      "Ayrı bir örnek aday için önce mevcut oturumu kapatın.",
    );
    await q.query("select pg_advisory_xact_lock(1102411333)");
    const count = (
      await q.query(`select count(*)::int as n from ${SCHEMA}.candidates`)
    ).rows[0].n;
    requireValue(
      count < 240,
      429,
      "Ayrık saha testinde örnek aday sınırına ulaşıldı.",
    );
    const login = "aday-" + randomBytes(6).toString("hex"),
      code = "TEST-" + randomBytes(12).toString("base64url");
    const id = (
      await q.query(
        `insert into ${SCHEMA}.candidates(login,proof) values($1,$2) returning id`,
        [login, codeHash(secret, "candidate:" + login + ":" + code)],
      )
    ).rows[0].id;
    const token = await addSession(q, secret, "candidate", id);
    if (hashValue)
      await q.query(`delete from ${SCHEMA}.sessions where token_hash=$1`, [
        hashValue,
      ]);
    return { token, receipt: { login, code } };
  }
  only(b, ["login", "code"]);
  if (b.action === "candidateLogin") {
    requireValue(
      typeof b.login === "string" &&
        /^aday-[a-f0-9]{12}$/.test(b.login) &&
        typeof b.code === "string" &&
        /^TEST-[a-zA-Z0-9_-]{16}$/.test(b.code),
      401,
      "Örnek aday hesabı doğrulanamadı.",
    );
    const id = (
      await q.query(
        `select id from ${SCHEMA}.candidates where login=$1 and proof=$2`,
        [b.login, codeHash(secret, "candidate:" + b.login + ":" + b.code)],
      )
    ).rows[0]?.id;
    requireValue(id, 401, "Örnek aday hesabı doğrulanamadı.");
    const token = await addSession(q, secret, "candidate", id);
    if (hashValue)
      await q.query(`delete from ${SCHEMA}.sessions where token_hash=$1`, [
        hashValue,
      ]);
    return { token, receipt: {} };
  }
  const station =
    b.login === "saha.kapi1" ? 1 : b.login === "saha.kapi2" ? 2 : null;
  requireValue(
    (b.login === "saha.hr" || station) && hex64(b.code) && equal(staff, b.code),
    401,
    "Örnek saha tesis hesabı doğrulanamadı.",
  );
  const token = await addSession(
    q,
    secret,
    station ? "gate" : "hr",
    undefined,
    station ?? undefined,
  );
  if (hashValue)
    await q.query(`delete from ${SCHEMA}.sessions where token_hash=$1`, [
      hashValue,
    ]);
  return { token, receipt: {} };
}
function allowed(s: Session | null, role: Actor): asserts s is Session {
  requireValue(
    s && s.actor === role,
    403,
    role === "candidate"
      ? "Örnek aday oturumu gerekli."
      : role === "hr"
        ? "Örnek İK oturumu gerekli."
        : "Örnek kapı oturumu gerekli.",
  );
}
const gateCode = (
  secret: string,
  session: string,
  station: number,
  time: string,
) =>
  "BAFRA-" +
  station +
  "-" +
  time +
  "-" +
  session +
  "." +
  codeHash(secret, "field-qr:" + station + ":" + time + ":" + session).slice(
    0,
    22,
  );
async function stationProof(
  q: PoolClient,
  secret: string,
  raw: unknown,
  now: number,
) {
  requireValue(
    typeof raw === "string" && raw.length <= 95,
    409,
    "Kapı kodu yanlış veya süresi doldu.",
  );
  const parsed =
    /^BAFRA-([12])-([a-z0-9]+)-([a-f0-9-]{36})\.([a-zA-Z0-9_-]{22})$/.exec(raw);
  requireValue(
    parsed && uuid(parsed[3]),
    409,
    "Kapı kodu yanlış veya süresi doldu.",
  );
  const [, station, period, session] = parsed,
    age = now - parseInt(period, 36) * 60000;
  requireValue(
    Number.isFinite(age) &&
      age >= 0 &&
      age < 75000 &&
      equal(raw, gateCode(secret, session, +station, period)),
    409,
    "Kapı kodu yanlış veya süresi doldu.",
  );
  const active = await q.query(
    `select 1 from ${SCHEMA}.sessions where id=$1 and actor='gate' and station=$2 and expires>now()`,
    [session, +station],
  );
  requireValue(active.rowCount, 409, "Kapı oturumu kapatılmış.");
  return +station;
}
const transitions = {
  review: ["hr", 1],
  offer: ["hr", 2],
  accept: ["candidate", 3],
  in: ["candidate", 4],
  out: ["candidate", 5],
  calculate: ["hr", 6],
} as const;
const eventReceipt = (app: Application, action: string, duplicate = false) => ({
  application: app.id,
  duplicate,
  phase: app.phase,
  ...(action === "in"
    ? { station: app.in_station }
    : action === "out"
      ? { station: app.out_station }
      : {}),
});
async function mutate(
  q: PoolClient,
  s: Session | null,
  b: Body,
  secret: string,
  now: number,
): Promise<Record<string, unknown>> {
  if (b.action === "issue") {
    only(b, ["id", "station"]);
    allowed(s, "gate");
    requireValue(
      s.station && (b.station === undefined || b.station === s.station),
      403,
      "Bu oturum başka istasyona ait.",
    );
    const period = Math.floor(now / 60000),
      code = gateCode(secret, s.id, s.station, period.toString(36));
    return {
      code,
      expires: (period + 1) * 60000 + 15000,
      station: s.station,
      image: await QRCode.toDataURL(code, {
        width: 260,
        margin: 4,
        errorCorrectionLevel: "M",
      }),
    };
  }
  if (b.action === "profile") {
    only(b, ["department", "experience", "availability"]);
    allowed(s, "candidate");
    requireValue(
      fields.department.some((x) => x === b.department) &&
        fields.experience.some((x) => x === b.experience) &&
        fields.availability.some((x) => x === b.availability),
      400,
      "Üç örnek profil seçeneğini de doldurun.",
    );
    await q.query(
      `update ${SCHEMA}.candidates set department=$1, experience=$2, availability=$3
       where id=$4 and department is null`,
      [b.department, b.experience, b.availability, s.candidate],
    );
    return {};
  }
  if (b.action === "publish") {
    only(b, ["role", "slot", "seats"]);
    allowed(s, "hr");
    requireValue(
      [0, 1, 2, 3].some((x) => x === b.role) &&
        [0, 1, 2].some((x) => x === b.slot) &&
        Number.isInteger(b.seats) &&
        Number(b.seats) >= 1 &&
        Number(b.seats) <= 160,
      400,
      "Örnek ilan seçeneklerini kontrol edin.",
    );
    await q.query("select pg_advisory_xact_lock(1102411334)");
    const count = (
      await q.query(`select count(*)::int as n from ${SCHEMA}.jobs`)
    ).rows[0].n;
    requireValue(count < 24, 409, "Örnek ilan sınırına ulaşıldı.");
    const id = (
      await q.query(
        `insert into ${SCHEMA}.jobs(role,slot,seats) values($1,$2,$3) returning id`,
        [b.role, b.slot, b.seats],
      )
    ).rows[0].id;
    return { id };
  }
  requireValue(
    Number.isInteger(b.id) && Number(b.id) > 0 && Number(b.id) < 2147483648,
    400,
    "Örnek ilanı kontrol edin.",
  );
  if (b.action === "close" || b.action === "apply") {
    only(b, ["id"]);
    allowed(s, b.action === "close" ? "hr" : "candidate");
    const job = (
      await q.query(
        `select * from ${SCHEMA}.jobs where id=$1 ` +
          (b.action === "close" ? "for update" : "for share"),
        [b.id],
      )
    ).rows[0];
    requireValue(job && !job.closed, 404, "Örnek ilan bulunamadı.");
    if (b.action === "close") {
      const used = (
        await q.query(
          `select 1 from ${SCHEMA}.applications where job=$1 limit 1`,
          [b.id],
        )
      ).rowCount;
      requireValue(!used, 409, "Başvuru alan ilan bu testte kapatılamaz.");
      await q.query(`update ${SCHEMA}.jobs set closed=true where id=$1`, [
        b.id,
      ]);
      return {};
    }
    const valid = (
      await q.query(
        `select 1 from ${SCHEMA}.candidates where id=$1 and department is not null`,
        [s.candidate],
      )
    ).rowCount;
    requireValue(valid, 409, "Önce örnek aday profilini tamamlayın.");
    const added = (
      await q.query(
        `insert into ${SCHEMA}.applications(job,candidate) values($1,$2)
       on conflict (job,candidate) do nothing returning id,phase`,
        [b.id, s.candidate],
      )
    ).rows[0];
    const current =
      added ??
      (
        await q.query(
          `select id,phase from ${SCHEMA}.applications where job=$1 and candidate=$2`,
          [b.id, s.candidate],
        )
      ).rows[0];
    return { application: current.id, phase: current.phase, duplicate: !added };
  }
  requireValue(
    typeof b.action === "string" && Object.hasOwn(transitions, b.action),
    400,
    "Bilinmeyen örnek saha işlemi.",
  );
  const action = b.action as keyof typeof transitions,
    [role, phase] = transitions[action];
  only(
    b,
    role === "hr"
      ? ["id", "application"]
      : action === "in" || action === "out"
        ? ["id", "code"]
        : ["id"],
  );
  allowed(s, role);
  if (role === "hr")
    requireValue(
      uuid(b.application),
      400,
      "İncelenecek örnek başvuruyu seçin.",
    );
  // Accept serializes capacity per job. Other transitions lock only this application.
  const booking =
    action === "accept"
      ? (
          await q.query(
            `select seats,closed from ${SCHEMA}.jobs where id=$1 for update`,
            [b.id],
          )
        ).rows[0]
      : null;
  const app = (
    await q.query<Application>(
      `select id,job,phase,in_station,out_station from ${SCHEMA}.applications
     where job=$1 and ${role === "hr" ? "id" : "candidate"}=$2 for no key update`,
      [b.id, role === "hr" ? b.application : s.candidate],
    )
  ).rows[0];
  requireValue(app, 404, "Örnek başvuru bulunamadı.");
  if (app.phase > phase) return eventReceipt(app, action, true);
  requireValue(app.phase === phase, 409, "Önce önceki adımı tamamlayın.");
  if (action === "accept") {
    const current = (
      await q.query(
        `select count(*)::int as n from ${SCHEMA}.applications where job=$1 and phase>=4`,
        [b.id],
      )
    ).rows[0].n;
    requireValue(
      booking && !booking.closed && current < booking.seats,
      409,
      "Örnek vardiya kontenjanı doldu.",
    );
  }
  const station =
    action === "in" || action === "out"
      ? await stationProof(q, secret, b.code, now)
      : null;
  const updated = (
    await q.query<Application>(
      `update ${SCHEMA}.applications set phase=phase+1
     ${action === "in" ? ",in_at=now(),in_station=$2" : action === "out" ? ",out_at=now(),out_station=$2" : ""}
     where id=$1 returning id,job,phase,in_station,out_station`,
      station ? [app.id, station] : [app.id],
    )
  ).rows[0];
  return eventReceipt(updated, action);
}

export async function concordeField(
  req: IncomingMessage,
  res: ServerResponse,
  operation: string,
  now = Date.now(),
) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.setHeader("Vary", "Cookie");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const reply = (status: number, data: unknown) => {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  };
  let q: PoolClient | undefined;
  try {
    const isRead = operation === "state" && req.method === "GET";
    requireValue(
      isRead || (operation === "action" && req.method === "POST"),
      405,
      "İşlem desteklenmiyor.",
    );
    if (!isRead) originCheck(req);
    const b = isRead ? {} : await jsonBody(req);
    const connection = database(),
      token = getToken(req);
    const hashValue = token ? stem(connection.secret, token) : undefined;
    q = await connection.pool.connect();
    const marker = await q.query(
      `select 1 from ${SCHEMA}.installation where marker='synthetic-field-v1' and current_database()=$1`,
      [DB],
    );
    requireValue(marker.rowCount, 503, "Ayrık saha veritabanı doğrulanamadı.");
    if (isRead)
      return reply(200, await sessionState(q, await context(q, hashValue)));
    await q.query("begin");
    await q.query("set local statement_timeout=9000");
    let session = await context(q, hashValue),
      receipt: { [key: string]: unknown },
      issued: string | undefined;
    if (
      ["register", "candidateLogin", "managerLogin", "logout"].some(
        (x) => x === b.action,
      )
    ) {
      const auth = await authenticate(
        q,
        session,
        b,
        connection.secret,
        connection.staff,
        hashValue,
      );
      issued = auth.token;
      receipt = auth.receipt;
      session = issued
        ? await context(q, stem(connection.secret, issued))
        : null;
    } else {
      receipt = await mutate(q, session, b, connection.secret, now);
    }
    await q.query("commit");
    if (issued !== undefined)
      setCookie(res, issued, issued ? Math.floor(TTL / 1000) : 0);
    return reply(200, { ...(await sessionState(q, session)), receipt });
  } catch (error) {
    if (q) await q.query("rollback").catch(() => undefined);
    if (error instanceof Fault)
      return reply(error.status, { message: error.message });
    const code =
      error && typeof error === "object" && "code" in error ? error.code : "";
    if (
      ["42P01", "3F000", "08006", "ECONNREFUSED", "57014"].includes(
        String(code),
      )
    )
      return reply(503, {
        message:
          "Ayrık saha bağlantısı hazır değil. Sonucu doğrulamak için önce sayfayı yenileyin.",
      });
    return reply(500, {
      message:
        "Örnek saha işleminin sonucu doğrulanamadı. Yenileyip aynı adımı kontrol edin.",
    });
  } finally {
    q?.release();
  }
}
