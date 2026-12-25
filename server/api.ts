import {
  platformActions,
  platformAction,
  platformOverview,
  platformBulletins,
  classifyError,
  pilotQuotaFor,
} from "./platform.ts";
import { suggestions } from "./recommendations.ts";
import {
  captureLocalOutbox,
  communicationActions,
  communicate,
  conversations,
  thread,
} from "./communications.ts";
import { workerEarnings } from "./earnings.ts";
import { planRequest, previewPublication } from "./planning.ts";
import { hrAction, talentPool } from "./hr.ts";
import { hotelOverview } from "./hotel-overview.ts";
import { workerApplication } from "./applications.ts";
import {
  careerFor,
  careerText,
  careerAction,
  checkMediaAccess,
} from "./career.ts";
import { makeRecovery, useRecovery } from "./recovery.ts";
import { getOnboarding, saveOnboarding } from "./onboarding.ts";
import { pilotDemo } from "./demo.ts";
import { pilotCatalog, saveFavorite, workerCatalog } from "./catalog.ts";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { z } from "zod";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import {
  db,
  settings,
  tx,
  check,
  token,
  digest,
  sign,
  Fault,
  Scope,
  verify,
  open,
  str,
  hash,
  type Body,
  type Member,
  type Row,
} from "./core.ts";
import { lockPreview } from "./preview.ts";
import { concordeDemo } from "./concorde-demo.ts";
import { workforce, tick } from "./work.ts";
import { kiosk, attendance, scanAssignment } from "./attendance.ts";
import { finance, csv, compute } from "./finance.ts";

const grants: Record<string, string[]> = {
  platform: [],
  admin: ["audit", "rule", "privacy"],
  lead: [
    "shift",
    "request",
    "assignment",
    "event",
    "sheet",
    "change",
    "exception",
  ],
  hr: [
    "profile",
    "document",
    "evaluation",
    "invitation",
    "shift",
    "request",
    "application",
    "offer",
    "assignment",
    "event",
    "sheet",
    "change",
    "exception",
    "dispute",
  ],
  gate: ["assignment"],
  worker: [
    "profile",
    "document",
    "bank",
    "application",
    "offer",
    "assignment",
    "event",
    "sheet",
    "change",
    "dispute",
    "pay",
    "transfer",
    "notice",
    "invitation",
    "difference",
    "privacy",
  ],
  prepare: [
    "sheet",
    "pay",
    "period",
    "batch",
    "transfer",
    "result",
    "difference",
    "bank",
  ],
  approve: [
    "sheet",
    "pay",
    "period",
    "batch",
    "transfer",
    "result",
    "difference",
    "bank",
  ],
};
function safe(r: Row, role: string) {
  const d = { ...r.data };
  delete d.cipher;
  delete d.key;
  if (role === "gate")
    return { ...r, data: { title: d.title, start: d.start, end: d.end } };
  if (role === "worker") {
    delete d.budget;
    delete d.by;
    delete d.approvedBy;
    delete d.cost;
    delete d.employerExtra;
    delete d.checkedBy;
    delete d.reviewer;
    if (r.kind === "offer" && d.terms) {
      const terms = { ...d.terms };
      delete terms.budget;
      d.terms = terms;
    }
  }
  return { ...r, data: d };
}
async function view(s: Scope, query: Body) {
  const { user: u, site } = s;
  const depts =
    u.role === "gate"
      ? []
      : (
          await s.q.query(
            "select id,label from departments where site=$1 and ($2::uuid is null or id=$2) order by label",
            [site.id, u.dept],
          )
        ).rows;
  const rows = s.rows.filter((r) => {
    if (u.role === "worker" && r.kind === "shift")
      return (
        ["full", "published"].includes(r.state) ||
        s.list("application", r.id).some((a) => a.worker === u.id)
      );
    if (!grants[u.role]?.includes(r.kind)) return false;
    if (r.kind === "document" && r.data.purpose) return false;
    if (u.role === "gate")
      return (
        r.state === "active" &&
        r.data.start < s.now + 86400000 &&
        r.data.end > s.now - 86400000
      );
    return u.role !== "worker" || r.worker === u.id;
  });
  const workers = Array.from(
    new Set(rows.map((r) => r.worker).filter(Boolean)),
  );
  const members = (
    await s.q.query(
      "select id,name,role,enabled,dept from members where site=$1 and ((role<>'platform' and $2) or id=any($3::uuid[]))",
      [site.id, u.role === "admin", workers],
    )
  ).rows;
  if (u.role === "gate")
    members.forEach((m) => {
      m.name = m.name.slice(0, 1) + "… · " + m.id.slice(-4);
    });
  const other = (
    await s.q.query(
      "select s.slug,s.name,m.role from members m join sites s on m.site=s.id where m.account=$1 and m.enabled",
      [u.account],
    )
  ).rows;
  const q = String(query.q ?? "")
    .slice(0, 60)
    .toLocaleLowerCase("tr");
  const filtered = rows.filter(
    (r) =>
      (!query.kind || r.kind === query.kind) &&
      (!query.dept || r.dept === query.dept) &&
      (!q ||
        JSON.stringify(safe(r, u.role)).toLocaleLowerCase("tr").includes(q) ||
        members.some(
          (m) =>
            r.worker === m.id && m.name.toLocaleLowerCase("tr").includes(q),
        )),
  );
  const page = z.coerce
    .number()
    .int()
    .min(0)
    .parse(query.page ?? 0);
  const estimates =
    u.role === "worker"
      ? rows
          .filter(
            (r) =>
              r.kind === "sheet" &&
              r.data.rawOut &&
              !s.list("pay", r.id).length,
          )
          .map((h) => {
            const a = s.get("assignment", h.parent!);
            return {
              id: h.id,
              title: a.data.title,
              start: a.data.start,
              amount: compute(a, h.data, site.zone).total,
            };
          })
      : [];
  return {
    estimates,
    bulletins: await platformBulletins(s),
    ...(u.role === "worker" ? { qrWindow: site.policy.window } : {}),
    user: { id: u.id, name: u.name, role: u.role, dept: u.dept },
    site: {
      ...site,
      policy:
        u.role === "admin"
          ? site.policy
          : { brand: site.policy.brand, color: site.policy.color },
    },
    members,
    depts,
    other,
    now: s.now,
    rows: filtered
      .reverse()
      .slice(page * 250, (page + 1) * 250)
      .map((r) => safe(r, u.role)),
    total: filtered.length,
  };
}
export async function jobs(now = Date.now()) {
  const sites = (
    await db.query(
      "select distinct on (site) * from members where role in ('hr','admin') and enabled order by site,role desc",
    )
  ).rows;
  for (const actor of sites)
    await tx(async (q) => {
      const s = await Scope.load(q, actor, now);
      tick(s);
      await s.flush();
      await captureLocalOutbox(q, actor.site, now);
    });
}
const current = (req: Request) =>
  digest(
    (req.headers.cookie ?? "").match(/(?:^|; *)ev=([a-f0-9]{64})/)?.[1] ?? "",
  );
const qrRequest = (req: Request) =>
  settings.concordeStaging === true &&
  req.method === "POST" &&
  /^\/qr\/?$/i.test(req.path);
const qrJSON = express.json({ limit: "8kb" });
const appJSON = express.json({ limit: "3mb" });
const cookie = {
  secure: !!settings.preview,
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/",
  maxAge: 8 * 3600000,
};
export function application(clock = Date.now) {
  const app = express();
  if (settings.preview) app.set("trust proxy", 1);
  if (settings.concordeStaging)
    app.use((_req, res, next) => {
      res.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      next();
    });
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "blob:"],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          upgradeInsecureRequests: null,
        },
      },
      strictTransportSecurity: settings.preview ? { maxAge: 86400 } : false,
    }),
  );
  if (!settings.preview)
    app.all("/concorde-demo-api/:operation", (req, res) =>
      concordeDemo(req, res, req.params.operation),
    );
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      if (
        req.method === "POST" &&
        (req.get("X-Pilot") !== "1" ||
          !req.is("application/json") ||
          req.get("sec-fetch-site") === "cross-site")
      )
        return res.status(403).json({ error: "Kaynak doğrulanmadı." });
      next();
    },
    rateLimit({
      limit: 450,
      windowMs: 60000,
      skip: qrRequest,
      message: { error: "İstek sınırı aşıldı." },
    }),
    rateLimit({
      windowMs: 60000,
      limit: 900,
      skip: (req) => !qrRequest(req),
      message: { error: "Kapı çok yoğun. Bir dakika sonra tekrar okutun." },
    }),
    (req, res, next) => (qrRequest(req) ? qrJSON : appJSON)(req, res, next),
  );
  if (settings.preview) lockPreview(app, settings.preview);
  else
    app.get("/api/access", (_req, res) => {
      res.json({
        preview: false,
        unlocked: true,
        ...(settings.concordeStaging ? { privateSite: "concorde" } : {}),
      });
    });
  if (settings.concordeStaging)
    app.use("/api", (req, res, next) => {
      const action =
        typeof req.body?.action === "string" ? req.body.action.trim() : "";
      if (
        req.path.toLowerCase() === "/demo" ||
        (req.path.toLowerCase().startsWith("/portal/") &&
          req.path !== "/portal/concorde") ||
        (["/login", "/context"].includes(req.path.toLowerCase()) &&
          req.body?.slug !== "concorde") ||
        [
          "openSite",
          "join",
          "account",
          "verifyBank",
          "send",
          "reconcile",
          "retry",
          "regroup",
        ].includes(action)
      )
        return res
          .status(403)
          .json({ error: "Bu işlem özel Concorde test alanında kapalı." });
      next();
    });
  app.get("/api/health", async (req, res) => {
    await db.query("select 1");
    res.json({ ok: true, pilot: true });
  });
  app.post(
    "/api/demo",
    rateLimit({
      limit: 8,
      windowMs: 60000,
      message: {
        error: "Çok sık talep oluşturuldu. Bir dakika sonra tekrar deneyin.",
      },
    }),
    async (req, res) => {
      res.status(200).json(await pilotDemo(req.body));
    },
  );
  app.post(
    "/api/recovery",
    rateLimit({
      limit: 6,
      windowMs: 60000,
      message: { error: "Çok fazla deneme. Bir dakika sonra tekrar deneyin." },
    }),
    async (req, res) => {
      res.json(await useRecovery(req.body));
    },
  );
  app.get("/api/portal/:slug", async (req, res) => {
    res.json(await pilotCatalog(req.params.slug, req.query, clock()));
  });
  app.post(
    "/api/login",
    rateLimit({
      windowMs: 60000,
      limit: 12,
      skipSuccessfulRequests: true,
      message: {
        error: "Çok fazla hatalı giriş. Bir dakika sonra tekrar deneyin.",
      },
    }),
    async (req, res) => {
      const b = z
        .object({
          login: z.string().regex(/^[a-z0-9._-]{3,48}$/),
          password: str.max(128),
          slug: str,
          role: str.optional(),
          register: z.boolean().optional(),
          name: str.optional(),
        })
        .parse(req.body);
      const raw = token();
      await tx(async (q) => {
        if (b.register) {
          check(
            b.password.length >= 12 && b.name,
            "Ad ve en az 12 karakterli parola gerekli.",
          );
          const account = (
            await q.query(
              "insert into accounts(login,secret) values($1,$2) returning id",
              [b.login, hash(b.password)],
            )
          ).rows[0];
          const site = (
            await q.query("select id from sites where slug=$1 for update", [
              b.slug,
            ])
          ).rows[0];
          check(site, "Tesis yok.");
          await pilotQuotaFor(q, site.id, "members");
          await q.query(
            "insert into members(account,role,site,name) values($1,'worker',$2,$3)",
            [account.id, site.id, b.name],
          );
        }
        const member = (
          await q.query(
            "select m.id,a.secret from members m join sites s on m.site=s.id join accounts a on m.account=a.id where m.enabled and s.slug=$1 and a.login=$2 and ($3::text is null or m.role=$3) limit 1",
            [b.slug, b.login, b.role ?? null],
          )
        ).rows[0];
        check(
          member && verify(b.password, member.secret),
          "Tesis, kullanıcı adı veya parola hatalı.",
          401,
        );
        await q.query("delete from sessions where token=$1 or expires<now()", [
          current(req),
        ]);
        await q.query(
          "insert into sessions(token,member,expires) values($1,$2,now()+interval '8 hours')",
          [digest(raw), member.id],
        );
      });
      res.cookie("ev", raw, cookie).json({ ok: true });
    },
  );
  app.post("/api/context", async (req, res) => {
    const raw = token();
    await tx(async (q) => {
      const m = (
        await q.query(
          "select dest.id,a.secret from sessions x join members src on src.id=x.member join accounts a on a.id=src.account join members dest on dest.account=a.id join sites t on t.id=dest.site where x.token=$1 and src.enabled and dest.enabled and x.expires>now() and t.slug=$2 and dest.role=$3",
          [current(req), str.parse(req.body.slug), str.parse(req.body.role)],
        )
      ).rows[0];
      check(
        m && verify(str.parse(req.body.password), m.secret),
        "Üyelik doğrulanmadı.",
        403,
      );
      await q.query("delete from sessions where token=$1", [current(req)]);
      await q.query(
        "insert into sessions(token,member,expires) values($1,$2,now()+interval '8 hours')",
        [digest(raw), m.id],
      );
    });
    res.cookie("ev", raw, cookie).json({ ok: true });
  });
  app.post("/api/logout", async (req, res) => {
    await db.query("delete from sessions where token=$1", [current(req)]);
    res.clearCookie("ev", { path: "/" }).json({ ok: true });
  });
  app.post(
    "/api/act",
    rateLimit({
      windowMs: 60000,
      limit: 30,
      skipSuccessfulRequests: true,
      message: { error: "Bir dakika sonra tekrar deneyin." },
    }),
  );
  if (settings.concordeStaging)
    app.post(
      "/api/qr",
      rateLimit({
        windowMs: 60000,
        limit: 40,
        keyGenerator: current,
        message: {
          error: "Bu oturumda çok sık QR okutuldu. Bir dakika bekleyin.",
        },
      }),
    );
  app.all("/api/:op{/:id}", async (req, res) => {
    const op = req.params.op,
      b = req.body ?? {},
      scans =
        settings.concordeStaging === true &&
        (op === "qr" || (op === "act" && b.action === "scan"));
    if (op === "qr") check(settings.concordeStaging, "İşlem bulunamadı.", 404);
    check(
      req.method ===
        (op === "act" || op === "pulse" || op === "qr" ? "POST" : "GET"),
      "Geçersiz yöntem.",
      405,
    );
    const result = await tx(async (q) => {
      const user: Member = (
        await q.query(
          "select m.*,a.secret,s.token as session from sessions s join members m on m.id=s.member join accounts a on a.id=m.account where s.token=$1 and m.enabled and s.expires>now()" +
            (scans ? "" : settings.preview ? " for share of s" : " for share"),
          [current(req)],
        )
      ).rows[0];
      check(user, "Lütfen tekrar oturum açın.", 401);
      if (op === "pulse") {
        check(settings.preview, "Yalnız önizleme.", 404);
        const actor = (
          await q.query(
            "select * from members where site=$1 and enabled and role in ('hr','admin') order by role desc limit 1",
            [user.site],
          )
        ).rows[0];
        check(actor, "Yetkili tesis üyesi yok.");
        const pulse = await Scope.load(q, actor, clock());
        tick(pulse);
        await pulse.flush();
        await captureLocalOutbox(q, user.site, clock());
        return { ok: true };
      }
      if (op === "hotel-overview")
        return hotelOverview(q, user, req.query, clock());
      if (op === "worker-jobs")
        return workerCatalog(q, user, req.query, clock());
      if (op === "act" && b.action === "favoriteShift")
        return saveFavorite(q, user, b, clock());
      if (scans)
        return scanAssignment(q, user, { ...b, action: "scan" }, clock());
      if (op === "kiosk" && settings.concordeStaging) {
        check(user.role === "gate", "Bu işlem için yetkiniz yok.", 403);
        return kiosk(await Scope.loadView(q, user, clock(), []));
      }
      const s =
        op === "view" || op === "platform-overview"
          ? await Scope.loadView(q, user, clock(), grants[user.role] ?? [])
          : await Scope.load(q, user, clock(), op === "act");
      switch (op) {
        case "conversations":
          return conversations(s, req.query);
        case "conversation":
          return thread(s, String(req.params.id), req.query);
        case "suggestions":
          return suggestions(s, req.query);
        case "platform-overview":
          return platformOverview(s, req.query);
        case "worker-earnings":
          return workerEarnings(s, req.query);
        case "view":
          return view(s, req.query);
        case "publication-preview":
          return previewPublication(s, String(req.params.id));
        case "hr-pool":
          return talentPool(s, req.query);
        case "career":
          return careerFor(s, req.params.id);
        case "career-download":
          return { careerText: careerText(s) };
        case "application":
          return workerApplication(s, String(req.params.id));
        case "onboarding":
          return getOnboarding(s);
        case "kiosk":
          return kiosk(s);
        case "csv":
          return { csv: csv(s, req.query) };
        case "file": {
          s.allow("worker", "hr");
          const r = s.get("document", String(req.params.id)),
            t = Number(req.query.t);
          checkMediaAccess(s, r);
          check(
            t > s.now &&
              sign([user.session, r.id, t].join(":")) === req.query.sig,
            "Belge bağlantısı geçersiz.",
            403,
          );
          const data = (
            await q.query(
              "select encrypted from vault where site=$1 and doc=$2",
              [s.site.id, r.id],
            )
          ).rows[0];
          check(data, "Belge yok.", 404);
          return Buffer.from(open(data.encrypted), "base64");
        }
        case "act": {
          const action = str.max(40).parse(b.action);
          for (const field of ["approve", "accept"])
            if (field in b) z.boolean().parse(b[field]);
          if (platformActions.has(action)) {
            const result = await platformAction(s, b);
            await s.flush();
            return result;
          }
          if (communicationActions.has(action)) {
            const result = await communicate(s, b);
            await s.flush();
            return result;
          }
          if (action === "planRequest") {
            const planned = await planRequest(s, b);
            await s.flush();
            return planned;
          }
          if (action === "makeRecovery") return makeRecovery(s, b);
          if (action === "saveOnboarding") {
            const progress = await saveOnboarding(s, b);
            await s.flush();
            return progress;
          }
          if (action === "bulkInvite") {
            s.allow("hr");
            const ids = [
              ...new Set(z.array(z.uuid()).min(1).max(20).parse(b.ids)),
            ];
            const shift = z.uuid().parse(b.shift);
            // The same single-invite validation checks consent, tenancy, eligibility,
            // deadline and existing invitations before creating any row.
            s.get("shift", shift, ["published"]);
            const results = [];
            for (const id of ids) {
              try {
                const r = await hrAction(s, {
                  action: "inviteWorker",
                  id,
                  shift,
                });
                check(r, "Davet oluşturulamadı.");
                s.audit("inviteWorker", r);
                results.push({ id, invitation: r.id, ok: true });
              } catch (e) {
                if (!(e instanceof Fault) && !(e instanceof z.ZodError))
                  throw e;
                results.push({
                  id,
                  error:
                    e instanceof Fault ? e.message : "Alanları kontrol edin.",
                });
              }
            }
            await s.flush();
            return { results };
          }
          if (action === "bulk") {
            s.allow("hr");
            const results = [];
            for (const id of z.array(z.uuid()).max(100).parse(b.ids)) {
              try {
                const r = await workforce(s, { ...b, action: "decide", id });
                s.audit("decide", s.get("application", id));
                results.push({ id: r?.id, ok: true });
              } catch (e) {
                if (!(e instanceof Fault) && !(e instanceof z.ZodError))
                  throw e;
                results.push({
                  id,
                  error:
                    e instanceof Fault ? e.message : "Alanları kontrol edin.",
                });
              }
            }
            await s.flush();
            return { results };
          }
          const result =
            careerAction(s, b) ??
            (await hrAction(s, b)) ??
            (await workforce(s, b)) ??
            (await attendance(s, b)) ??
            finance(s, b);
          check(result, "İşlem bulunamadı.", 404);
          if (
            [
              "role",
              "toggle",
              "member",
              "join",
              "department",
              "policy",
            ].includes(action)
          )
            s.add("audit", "recorded", {
              actor: user.id,
              action,
              target: result.id,
            });
          else if (!["scan", "reconcile"].includes(action))
            s.audit(
              action,
              s.rows.find((r) => r.id === result.id),
              b.reason,
            );
          else if (
            action === "reconcile" &&
            s.list("audit").every((r) => r.data.importId !== digest(b.csv))
          )
            s.add(
              "audit",
              "recorded",
              { actor: user.id, action, importId: digest(b.csv) },
              s.get("batch", b.id),
              null,
            );
          await s.flush();
          return {
            id: result.id,
            link: result.link,
            ...(["publish", "submit"].includes(action)
              ? { publication: result.state }
              : {}),
          };
        }
        default:
          throw new Fault("Bulunamadı.", 404);
      }
    });
    if (Buffer.isBuffer(result)) res.type("image/jpeg").send(result);
    else if ("careerText" in result)
      res
        .attachment("liveStaff-dijital-cv.txt")
        .type("text/plain")
        .send(result.careerText);
    else res.json(result);
  });
  if (!settings.preview) {
    const publicRoutes = ["/concorde-demo/aday", "/concorde-demo/yonetim"];
    if (process.env.CONCORDE_PUBLIC_ROOT === "1") publicRoutes.push("/");
    app.get(publicRoutes, (_req, res) =>
      res.sendFile(resolve("dist/concorde-demo/index.html")),
    );
    app.use(express.static("dist"));
    app.get("/{*path}", (req, res) => res.sendFile(resolve("dist/index.html")));
  } else
    app.use((_req, res) => {
      res.status(404).json({ error: "Bulunamadı." });
    });
  app.use((e: any, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(e);
    classifyError(
      e instanceof Fault ? e.code : e instanceof z.ZodError ? 400 : 500,
    );
    const trace = randomUUID();
    const known =
      e instanceof Fault
        ? e
        : e instanceof z.ZodError || e.status === 400
          ? new Fault("Alanları ve sayısal değerleri kontrol edin.", 400)
          : e.status === 413
            ? new Fault("İstek verisi çok büyük.", 413)
            : e.code === "23P01"
              ? new Fault("Başka bir vardiya ile çakışıyor.")
              : e.code === "23505"
                ? new Fault("Kayıt zaten var.")
                : ["23503", "22P02"].includes(e.code)
                  ? new Fault("Geçersiz tesis veya kayıt.", 400)
                  : null;
    if (!known)
      console.error(
        JSON.stringify({ trace, type: "request", code: e.code ?? "unknown" }),
      );
    res
      .status(known?.code ?? 500)
      .json({ trace, error: known?.message ?? "İşlem tamamlanamadı." });
  });
  return app;
}
