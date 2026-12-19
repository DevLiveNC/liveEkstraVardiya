import pg, { type PoolClient } from "pg";
import {
  randomUUID,
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
  createHmac,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { z } from "zod";
import { DateTime } from "luxon";
import { config } from "./config.ts";
import { basename } from "node:path";
export const settings = config(
  process.env,
  basename(process.argv[1] ?? "") === "preview-setup.ts",
);
export const db = new pg.Pool(settings.db);
db.on("error", () =>
  console.error(JSON.stringify({ type: "pool", status: "disconnected" })),
);
const key = Buffer.from(
  z
    .string()
    .regex(/^[0-9a-f]{64}$/i)
    .parse(process.env.APP_KEY),
  "hex",
);
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const sign = (s: string) =>
  createHmac("sha256", key).update(s).digest("base64url");
export const token = () => randomBytes(32).toString("hex");
export const hash = (password: string, salt = token()) =>
  salt + ":" + scryptSync(password, salt, 32).toString("hex");
export function verify(password: string, secret: string) {
  const h = hash(password, secret.split(":")[0]);
  return (
    secret.length === h.length &&
    timingSafeEqual(Buffer.from(secret), Buffer.from(h))
  );
}
export function seal(s: string) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key, iv);
  return Buffer.concat([iv, c.update(s), c.final(), c.getAuthTag()]).toString(
    "base64",
  );
}
export function open(s: string) {
  const b = Buffer.from(s, "base64"),
    c = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
  c.setAuthTag(b.subarray(-16));
  return Buffer.concat([c.update(b.subarray(12, -16)), c.final()]).toString();
}
export class Fault extends Error {
  constructor(
    message: string,
    public code = 409,
  ) {
    super(message);
  }
}
export function check(
  value: unknown,
  message = "Bu işlem artık yapılamaz.",
  code = 409,
): asserts value {
  if (!value) throw new Fault(message, code);
}
export const str = z.string().trim().min(1).max(400);
export const num = z.coerce.number().int().min(0).max(100000000);
export const reason = z.string().trim().min(4).max(300);
export const iso = (t: number) => new Date(t).toISOString();
export const minute = 60000;
export function time(s: string, zone: string) {
  const date = DateTime.fromISO(str.parse(s), { zone });
  check(date.isValid, "Saati kontrol edin.");
  return date.toMillis();
}
export type Body = Record<string, any>;
export interface Row {
  id: string;
  kind: string;
  state: string;
  parent: string | null;
  worker: string | null;
  dept: string | null;
  data: Body;
  created: Date;
}
export interface Member {
  id: string;
  role: string;
  site: string;
  dept: string | null;
  name: string;
  account: string;
  secret: string;
  session: string;
}
export interface Site {
  id: string;
  slug: string;
  name: string;
  zone: string;
  gate: string;
  company: string;
  policy: Body;
}
export const defaultPolicy = {
  recommendations: false,
  approval: true,
  documents: false,
  compliance: true,
  waitlist: true,
  block: true,
  accountApproval: true,
  retainDays: 365,
  hold: false,
  color: "#006960",
  brand: "Kıyı",
  window: 90,
};
export async function tx<T>(fn: (q: PoolClient) => Promise<T>) {
  const q = await db.connect();
  try {
    await q.query("BEGIN");
    if (settings.preview) await q.query("SET LOCAL statement_timeout = 12000");
    const data = await fn(q);
    await q.query("COMMIT");
    return data;
  } catch (e) {
    await q.query("ROLLBACK");
    throw e;
  } finally {
    q.release();
  }
}
export class Scope {
  private changed = new Set<string>();
  constructor(
    public q: PoolClient,
    public site: Site,
    public user: Member,
    public rows: Row[],
    public now: number,
  ) {}
  static async load(q: PoolClient, user: Member, now: number, write = true) {
    const site = (
      await q.query(
        "select * from sites where id=$1" + (write ? " for update" : ""),
        [user.site],
      )
    ).rows[0];
    check(site, "Tesis bulunamadı.", 404);
    site.policy = { ...defaultPolicy, ...site.policy };
    const rows = (
      await q.query(
        "select id,dept,worker,parent,kind,state,data,created from records where site=$1 and ($2::uuid is null or dept=$2) order by created,id",
        [site.id, user.role === "lead" ? user.dept : null],
      )
    ).rows;
    return new Scope(q, site, user, rows, now);
  }
  static async loadView(
    q: PoolClient,
    user: Member,
    now: number,
    kinds: string[],
  ) {
    const site = (await q.query("select * from sites where id=$1", [user.site]))
      .rows[0];
    check(site, "Tesis bulunamadı.", 404);
    site.policy = { ...defaultPolicy, ...site.policy };
    const rows =
      kinds.length || user.role === "worker"
        ? (
            await q.query(
              `select id,dept,worker,parent,kind,state,data,created from records r where r.site=$1
      and ($2::uuid is null or dept=$2)
      and ((r.kind=any($3::text[]) and (not $4 or r.worker=$5))
        or ($4 and r.kind='shift' and (r.state in ('published','full') or exists (
          select 1 from records a where a.site=r.site and a.kind='application' and a.parent=r.id and a.worker=$5
        ))))
      order by created,id`,
              [
                site.id,
                user.role === "lead" ? user.dept : null,
                kinds,
                user.role === "worker",
                user.id,
              ],
            )
          ).rows
        : [];
    return new Scope(q, site, user, rows, now);
  }
  allow(...roles: string[]) {
    check(roles.includes(this.user.role), "Bu işlem için yetkiniz yok.", 403);
  }
  auth(b: Body) {
    check(
      verify(str.parse(b.password), this.user.secret),
      "Şifrenizi tekrar doğrulayın.",
      403,
    );
  }
  list(kind: string, parent?: string) {
    return this.rows.filter(
      (r) => r.kind === kind && (!parent || parent === r.parent),
    );
  }
  get(kind: string, id: string, states?: string[]) {
    const r = this.rows.find((r) => r.id === id && r.kind === kind);
    check(r, "Kayıt bulunamadı.", 404);
    if (this.user.role === "worker" && r.worker !== null)
      check(r.worker === this.user.id, "Kayıt bulunamadı.", 404);
    if (states)
      check(
        states.includes(r.state),
        "Kaydın durumu değişti. Listeyi yenileyin.",
      );
    return r;
  }
  add(
    kind: string,
    state: string,
    data: Body = {},
    parent?: Row,
    worker: string | null = parent?.worker ?? null,
    dept: string | null = parent?.dept ?? null,
  ) {
    const r: Row = {
      id: randomUUID(),
      worker,
      dept,
      parent: parent?.id ?? null,
      kind,
      state,
      data,
      created: new Date(this.now),
    };
    this.rows.push(r);
    this.changed.add(r.id);
    return r;
  }
  update(row: Row, state: string, patch: Body = {}) {
    row.state = state;
    row.data = { ...row.data, ...patch };
    this.changed.add(row.id);
    return row;
  }
  notify(r: Row, message: string, key = message) {
    if (!r.worker) return;
    const id = r.id + "/" + key;
    if (!this.list("notice").some((n) => n.data.key === id))
      this.add("notice", "new", { key: id, message }, r);
  }
  audit(action: string, r?: Row, why?: string) {
    this.add(
      "audit",
      "recorded",
      {
        actor: this.user.id,
        role: this.user.role,
        action,
        reason: why ? reason.parse(why) : null,
      },
      r,
      null,
    );
  }
  async flush() {
    for (const r of this.rows) {
      if (!this.changed.has(r.id)) continue;
      await this.q.query(
        "insert into records(site,id,kind,state,worker,parent,dept,data,created) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do update set data=excluded.data,state=excluded.state where records.site=excluded.site",
        [
          this.site.id,
          r.id,
          r.kind,
          r.state,
          r.worker,
          r.parent,
          r.dept,
          r.data,
          r.created,
        ],
      );
      if (r.kind === "notice")
        await this.q.query(
          "insert into outbox(message) values($1) on conflict do nothing",
          [r.id],
        );
    }
    this.changed.clear();
  }
}
