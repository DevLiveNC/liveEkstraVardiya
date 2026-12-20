import { pilotQuota, pilotQuotaFor } from "./platform.ts";
import { z } from "zod";
import { checkMediaAccess } from "./career.ts";

import {
  Scope,
  type Row,
  type Body,
  check,
  num,
  str,
  time,
  minute,
  reason,
  seal,
  sign,
  token,
  hash,
} from "./core.ts";
export function eligible(s: Scope, w: string, shift: Row) {
  const profile = s.list("profile").find((r) => r.worker === w);
  check(profile?.state === "approved", "Önce İK profilinizi onaylamalı.");
  if (s.site.policy.compliance)
    check(profile.data.checks, "Sözleşme, işe giriş veya izin kontrolü eksik.");
  if (s.site.policy.documents || shift.data.document)
    check(
      s
        .list("document")
        .some(
          (x) =>
            !x.data.purpose &&
            x.worker === w &&
            x.state === "approved" &&
            (!shift.data.document || x.data.title === shift.data.document) &&
            x.data.until >= shift.data.end,
        ),
      "Gerekli belge onaysız veya geçerlilik süresi doluyor.",
    );
}
function offer(s: Scope, app: Row, until?: number) {
  const shift = s.get("shift", app.parent!, ["published"]);
  eligible(s, app.worker!, shift);
  const deadline = until ?? Math.min(shift.data.end, s.now + 30 * minute);
  check(
    deadline > s.now && deadline <= shift.data.end,
    "Teklif süresi hatalı.",
  );
  const rule = s
    .list("rule")
    .filter((r) => r.data.since <= shift.data.start)
    .sort(
      (a, b) => b.data.since - a.data.since || b.data.version - a.data.version,
    )[0];
  check(rule, "Geçerli ücret kuralı yok.");
  const r = s.add(
    "offer",
    "sent",
    { deadline, terms: shift.data, rule: rule.data, shift: shift.id },
    app,
  );
  s.update(app, "offered");
  s.notify(r, "Yeni vardiya teklifi: " + shift.data.title);
}
function promote(s: Scope, shift: Row) {
  if (
    !s.site.policy.waitlist ||
    shift.state !== "published" ||
    shift.data.end <= s.now
  )
    return;
  const candidates = s
    .list("application", shift.id)
    .filter((r) => r.state === "reserve")
    .sort((a, b) => a.data.rank - b.data.rank);
  for (const app of candidates) {
    try {
      offer(s, app);
      break;
    } catch {
      continue;
    }
  }
}
export function tick(s: Scope) {
  for (const o of s.list("offer").filter((r) => r.state === "sent")) {
    if (o.data.deadline <= s.now) {
      s.update(o, "expired");
      s.update(s.get("application", o.parent!), "expired");
      const shift = s.get("shift", o.data.shift);
      promote(s, shift);
      s.audit("expire", o);
    } else if (o.data.deadline - s.now <= 10 * minute)
      s.notify(o, "Teyit süresi dolmak üzere.");
  }
  for (const a of s.list("assignment").filter((r) => r.state === "active")) {
    if (a.data.start >= s.now && a.data.start - s.now < 60 * minute)
      s.notify(a, "Vardiyanız bir saat içinde başlıyor.");
    const sheet = s.list("sheet", a.id)[0];
    if (s.now > a.data.end && sheet?.state === "inside")
      s.update(sheet, "review", { flag: "Eksik çıkış" });
  }
}
const position = z.object({
  title: str,
  capacity: num.min(1).max(500),
  rate: num.min(1),
  mode: z.enum(["hour", "shift"]),
  document: z.string().max(80).default(""),
  experience: z.enum(["unset", "entry", "experienced"]).default("unset"),
});
export async function workforce(s: Scope, b: Body) {
  const { user: u, site, now } = s;
  switch (b.action) {
    case "join": {
      s.allow("worker");
      s.auth(b);
      const dest = (
        await s.q.query("select id from sites where slug=$1 for update", [
          str.parse(b.slug),
        ])
      ).rows[0];
      check(dest, "Tesis bulunamadı.", 404);
      await pilotQuotaFor(s.q, dest.id, "members");
      const m = (
        await s.q.query(
          "insert into members(site,account,role,name) values($1,$2,'worker',$3) returning id",
          [dest.id, u.account, str.max(48).parse(b.name)],
        )
      ).rows[0];
      return m;
    }
    case "privacy": {
      s.allow("worker");
      s.auth(b);
      check(
        !s
          .list("privacy")
          .some((p) => p.worker === u.id && p.state === "pending"),
        "Açık talebiniz var.",
      );
      return s.add("privacy", "pending", { opened: s.now }, undefined, u.id);
    }
    case "anonymize": {
      s.allow("admin");
      s.auth(b);
      const p = s.get("privacy", b.id, ["pending"]);
      check(!site.policy.hold, "Saklama istisnası etkin.");
      const owned = s.rows.filter(
        (x) => x.worker === p.worker && x.kind !== "privacy",
      );
      check(
        owned.every(
          (r) =>
            s.now - r.created.getTime() >= site.policy.retainDays * 86400000,
        ),
        "Saklama süresi henüz dolmadı.",
      );
      check(
        !owned.some((r) =>
          [
            "assignment",
            "pay",
            "transfer",
            "difference",
            "dispute",
            "event",
            "sheet",
          ].includes(r.kind),
        ),
        "Operasyon veya finans geçmişi var. Yetkili inceleme gerekiyor.",
      );
      await s.q.query(
        "delete from vault where site=$1 and doc in(select id from records where site=$1 and worker=$2)",
        [site.id, p.worker],
      );
      for (const row of owned.filter((r) =>
        [
          "document",
          "profile",
          "bank",
          "notice",
          "career",
          "talent",
          "invitation",
        ].includes(r.kind),
      )) {
        row.data = {};
        s.update(row, "archived");
      }
      await s.q.query(
        "update members set enabled=false,name='Anonim' where site=$1 and id=$2",
        [site.id, p.worker],
      );
      const recentChat = await s.q.query(
        `select 1 from staff_conversations c join staff_messages m on m.site=c.site and m.conversation=c.id
         where c.site=$1 and c.worker=$2 and m.created > $3 limit 1`,
        [
          site.id,
          p.worker,
          new Date(s.now - site.policy.retainDays * 86400000),
        ],
      );
      check(!recentChat.rowCount, "Konuşma saklama süresi henüz dolmadı.");
      await s.q.query(
        "delete from staff_conversations where site=$1 and worker=$2",
        [site.id, p.worker],
      );
      await s.q.query(
        "delete from staff_notification_preferences where site=$1 and member=$2",
        [site.id, p.worker],
      );
      await s.q.query("delete from sessions where member=$1", [p.worker]);
      return s.update(p, "resolved");
    }
    case "profile": {
      s.allow("worker");
      const data = {
        ...z
          .object({
            contact: str,
            experience: str,
            availability: str,
            skills: str,
          })
          .parse(b),
        name: u.name,
        checks: false,
      };
      const p = s.list("profile").find((r) => r.worker === u.id);
      return p
        ? s.update(p, "pending", data)
        : s.add("profile", "pending", data, undefined, u.id);
    }
    case "review": {
      s.allow("hr");
      const p = s.get("profile", b.id);
      const checks = ["contract", "notice", "permit", "papers"].every(
        (k) => b[k] === true,
      );
      if (b.approve && site.policy.compliance)
        check(
          checks,
          "Resmî bildirim, sözleşme, izin ve belge kontrolleri gerekiyor.",
        );
      s.notify(
        p,
        b.approve
          ? "Profiliniz onaylandı."
          : "Profil düzeltmesi: " + reason.parse(b.reason),
        token(),
      );
      return s.update(p, b.approve ? "approved" : "returned", {
        checks,
        checkedBy: u.id,
      });
    }
    case "document": {
      s.allow("worker");
      const input = Buffer.from(
        z.string().max(2800000).parse(b.image),
        "base64",
      );
      check(
        input.length <= 2097152 &&
          (input.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ||
            input.subarray(0, 3).toString("hex") === "ffd8ff"),
        "En fazla 2 MB JPG veya PNG seçin.",
      );
      const { default: sharp } = await import("sharp");
      const safe = await sharp(input, {
        limitInputPixels: 12000000,
        failOn: "warning",
      })
        .rotate()
        .resize(2000, 2000, { fit: "inside", withoutEnlargement: true })
        .jpeg()
        .toBuffer()
        .catch(() => null);
      check(safe, "Görsel açılamadı.");
      const purpose = b.purpose
        ? z.enum(["avatar", "cover"]).parse(b.purpose)
        : null;
      const until = purpose
        ? null
        : time(
            str.parse(b.until).length === 10 ? b.until + "T23:59:59" : b.until,
            site.zone,
          );
      check(until === null || until > now, "Belge tarihi geçmiş.");
      if (purpose) {
        for (const old of s
          .list("document")
          .filter((r) => r.worker === u.id && r.data.purpose === purpose)) {
          s.update(old, "archived");
          await s.q.query("delete from vault where site=$1 and doc=$2", [
            site.id,
            old.id,
          ]);
        }
      }
      const doc = s.add(
        "document",
        "pending",
        { title: str.parse(b.title), until, ...(purpose ? { purpose } : {}) },
        undefined,
        u.id,
      );
      await s.flush();
      await s.q.query(
        "insert into vault(site,doc,encrypted) values($1,$2,$3)",
        [site.id, doc.id, seal(safe.toString("base64"))],
      );
      return doc;
    }
    case "reviewDoc": {
      s.allow("hr");
      const r = s.get("document", b.id);
      checkMediaAccess(s, r);
      s.update(r, b.approve ? "approved" : "returned", {
        reason: b.approve ? null : reason.parse(b.reason),
      });
      s.notify(
        r,
        b.approve ? "Belge onaylandı." : "Belge iade edildi: " + r.data.reason,
        token(),
      );
      return r;
    }
    case "link": {
      s.allow("worker", "hr");
      const r = s.get("document", b.id),
        t = now + 60000;
      checkMediaAccess(s, r);
      return {
        id: r.id,
        link:
          "/api/file/" +
          r.id +
          "?t=" +
          t +
          "&sig=" +
          sign([u.session, r.id, t].join(":")),
      };
    }
    case "request": {
      s.allow("lead", "hr");
      const start = time(b.start, site.zone),
        end = time(b.end, site.zone),
        deadline = time(b.deadline, site.zone);
      const data = z
        .object({
          budget: num.min(1),
          venue: str,
          dress: str,
          shuttle: str,
          meal: z.boolean().optional(),
          meeting: str,
          terms: str,
          break: num.max(240),
        })
        .parse(b);
      check(
        now < deadline &&
          deadline <= start &&
          end > start + data.break * minute &&
          end - start <= 24 * 60 * minute,
        "Son başvuru, başlangıç, bitiş ve molayı kontrol edin.",
      );
      const positions = z.array(position).min(1).max(15).parse(b.positions);
      const dept = u.dept ?? z.uuid().parse(b.dept);
      check(
        (
          await s.q.query("select 1 from departments where site=$1 and id=$2", [
            site.id,
            dept,
          ])
        ).rowCount,
        "Departman bulunamadı.",
        404,
      );
      const req = s.add("request", "draft", data, undefined, null, dept);
      for (const p of positions)
        s.add(
          "shift",
          "draft",
          { ...data, ...p, start, end, deadline, currency: "TRY" },
          req,
        );
      return req;
    }
    case "submit":
    case "publish": {
      const submit = b.action === "submit";
      if (submit) s.allow("lead", "hr");
      else s.allow("hr");
      const req = s.get(
        "request",
        b.id,
        submit ? ["draft"] : ["pending", "draft"],
      );
      const state = submit && site.policy.approval ? "pending" : "published";
      const children = s.list("shift", req.id);
      check(children.length, "Bu talepte yayınlanacak pozisyon yok.");
      const estimated = children.reduce(
        (sum, r) =>
          sum +
          r.data.capacity *
            r.data.rate *
            (r.data.mode === "hour"
              ? ((r.data.end - r.data.start) / minute - r.data.break) / 60
              : 1),
        0,
      );
      check(
        estimated <= req.data.budget,
        "Talep bütçesi temel ücreti karşılamıyor.",
      );
      for (const shift of children) {
        check(shift.data.deadline > now, "Son başvuru tarihi geçti.");
        s.update(shift, state);
      }
      return s.update(req, state);
    }
    case "apply": {
      s.allow("worker");
      const shift = s.get("shift", b.id, ["published"]);
      check(shift.data.deadline > now, "Son başvuru tarihi geçti.");
      check(
        s.list("profile").some((r) => r.worker === u.id),
        "Önce profilinizi tamamlayın.",
      );
      check(
        !s.list("application", shift.id).some((r) => r.worker === u.id),
        "Daha önce başvurdunuz.",
      );
      return s.add("application", "pending", {}, shift, u.id);
    }
    case "withdrawApplication": {
      s.allow("worker");
      const app = s.get("application", z.uuid().parse(b.id), [
        "pending",
        "reserve",
        "offered",
      ]);
      const shift = s.get("shift", app.parent!);
      check(
        shift.data.start > now,
        "Başlamış vardiya başvurusu geri çekilemez.",
      );
      const note = reason.parse(b.reason);
      const offer = s.list("offer", app.id).find((r) => r.state === "sent");
      if (offer) s.update(offer, "withdrawn");
      s.update(app, "withdrawn", { withdrawnAt: now, withdrawalReason: note });
      if (offer) promote(s, shift);
      return app;
    }
    case "decide": {
      s.allow("hr");
      const app = s.get("application", b.id, ["pending", "reserve", "expired"]);
      const decision = z.enum(["offer", "reserve", "reject"]).parse(b.decision);
      if (decision === "offer")
        offer(s, app, b.deadline ? time(b.deadline, site.zone) : undefined);
      else {
        s.update(app, decision, { rank: num.parse(b.rank ?? 100) });
        s.notify(
          app,
          decision === "reserve"
            ? "Yedek listedesiniz."
            : "Başvurunuz kabul edilmedi.",
        );
      }
      return app;
    }
    case "respond": {
      s.allow("worker");
      const o = s.get("offer", b.id, ["sent"]),
        app = s.get("application", o.parent!),
        shift = s.get("shift", o.data.shift);
      check(o.data.deadline > now, "Teklif süresi doldu.");
      if (b.accept !== true) {
        s.update(app, "declined");
        s.update(o, "declined");
        promote(s, shift);
        return o;
      }
      check(shift.state === "published", "Kontenjan dolu veya ilan kapalı.");
      eligible(s, u.id, shift);
      const occupied = s
        .list("assignment", shift.id)
        .filter((a) => a.state === "active")
        .map((a) => a.data.seat);
      const seat = Array.from(
        { length: shift.data.capacity },
        (_, i) => i + 1,
      ).find((n) => !occupied.includes(n));
      check(seat, "Kontenjan doldu.");
      const a = s.add(
        "assignment",
        "active",
        {
          ...o.data.terms,
          rule: o.data.rule,
          accepted: now,
          offer: o.id,
          seat,
        },
        shift,
        u.id,
      );
      await s.q.query(
        "insert into reservations(site,assignment,account,span) values($1,$2,$3,tstzrange($4,$5,'[)'))",
        [
          site.id,
          a.id,
          u.account,
          new Date(a.data.start),
          new Date(a.data.end),
        ],
      );
      s.update(o, "accepted");
      s.update(app, "confirmed");
      if (occupied.length + 1 >= shift.data.capacity) s.update(shift, "full");
      s.notify(a, "Vardiyanız kesinleşti.");
      return a;
    }
    case "cancel":
    case "absent": {
      if (b.action === "cancel") s.allow("hr", "worker");
      else s.allow("lead", "hr");
      const a = s.get("assignment", b.id, ["active"]),
        shift = s.get("shift", a.parent!);
      check(
        !s.list("event", a.id).length &&
          !s.list("exception", a.id).some((r) => r.state === "pending"),
        "Başlamış vardiya iptal edilemez.",
      );
      if (b.action === "absent")
        check(now > a.data.start, "Vardiya henüz başlamadı.");
      await s.q.query(
        "delete from reservations where assignment=$1 and site=$2",
        [a.id, site.id],
      );
      s.update(a, b.action, {
        reason: reason.parse(b.reason),
        late: now >= a.data.start - 60 * minute,
      });
      s.update(
        s.get("application", s.get("offer", a.data.offer).parent!),
        b.action,
      );
      if (shift.state === "full") s.update(shift, "published");
      s.notify(a, "Vardiya durumu değişti: " + a.data.reason);
      promote(s, shift);
      return a;
    }
    case "editShift":
    case "cancelShift":
    case "closeShift": {
      s.allow("hr");
      const r = s.get("shift", b.id, ["published", "full"]);
      if (b.action === "closeShift") return s.update(r, "closed");
      const revision = r.data.revision ?? 0;
      if (b.expectedRevision !== undefined)
        check(
          z.number().int().min(0).parse(b.expectedRevision) === revision,
          "Vardiya güncellendi. Önce takvimi yenileyin.",
        );
      const edit = b.action === "editShift",
        why = reason.parse(b.reason);
      const start = time(
          b.start ?? new Date(r.data.start).toISOString(),
          site.zone,
        ),
        end = time(b.end ?? new Date(r.data.end).toISOString(), site.zone);
      check(
        !edit ||
          (end > Math.max(now, start + r.data.break * minute) &&
            end - start <= 1440 * minute),
        "Yeni saatler geçersiz.",
      );
      const deadline = edit
        ? Math.min(r.data.deadline, start)
        : r.data.deadline;
      s.update(r, edit ? "published" : "cancel", {
        revision: revision + 1,
        deadline,
        rate: num.min(1).parse(b.rate ?? r.data.rate),
        start,
        end,
        reason: why,
      });
      const renew = [];
      for (const a of s
        .list("assignment", r.id)
        .filter((a) => a.state === "active")) {
        check(
          !s.list("event", a.id).length && !s.list("exception", a.id).length,
          "Başlamış vardiya değiştirilemez.",
        );
        await s.q.query(
          "delete from reservations where assignment=$1 and site=$2",
          [a.id, site.id],
        );
        s.update(a, "cancel", { reason: why });
        s.notify(a, "Vardiya değişikliği: " + why);
        renew.push(s.get("application", s.get("offer", a.data.offer).parent!));
      }
      for (const o of s
        .list("offer")
        .filter((o) => o.data.shift === r.id && o.state === "sent")) {
        s.update(o, "cancel");
        s.notify(o, "Teklif değişikliği: " + why);
        renew.push(s.get("application", o.parent!));
      }
      for (const app of renew)
        if (edit) offer(s, app);
        else s.update(app, "cancel");
      return r;
    }
    case "policy": {
      s.allow("admin");
      const patch = z
        .object({
          recommendations: z.boolean().optional(),
          approval: z.boolean(),
          documents: z.boolean(),
          compliance: z.boolean(),
          waitlist: z.boolean(),
          block: z.boolean(),
          accountApproval: z.boolean(),
          retainDays: num.min(1),
          hold: z.boolean(),
          brand: str.max(32),
          color: z.enum(["#006960", "#24548d", "#703e68"]),
        })
        .parse(b);
      await s.q.query("update sites set policy=$2 where id=$1", [
        site.id,
        { ...site.policy, ...patch },
      ]);
      return site;
    }
    case "department": {
      s.allow("admin");
      await s.q.query("insert into departments(site,label) values($1,$2)", [
        site.id,
        str.parse(b.label),
      ]);
      return site;
    }
    case "member": {
      s.allow("admin");
      await pilotQuota(s, "members");
      s.auth(b);
      const role = z
        .enum(["lead", "gate", "worker", "prepare", "approve", "hr", "admin"])
        .parse(b.role);
      const login = z
        .string()
        .regex(/^[a-z0-9._-]{4,48}$/)
        .parse(b.login);
      const account = (
        await s.q.query(
          "insert into accounts(login,secret) values($1,$2) returning id",
          [login, hash(str.min(12).parse(b.newPassword))],
        )
      ).rows[0];
      return (
        await s.q.query(
          "insert into members(site,dept,account,role,name) values($1,$2,$3,$4,$5) returning id",
          [
            site.id,
            role === "lead" ? b.dept : null,
            account.id,
            role,
            str.parse(b.name),
          ],
        )
      ).rows[0];
    }
    case "role": {
      s.allow("admin");
      s.auth(b);
      const role = z
        .enum(["lead", "gate", "prepare", "approve", "hr"])
        .parse(b.role);
      const m = (
        await s.q.query(
          "update members set role=$1,dept=$2 where id=$3 and site=$4 and role not in ('admin','platform','worker') returning id",
          [role, role === "lead" ? b.dept : null, b.id, site.id],
        )
      ).rows[0];
      check(m, "Bu üyenin rolü değiştirilemez.");
      await s.q.query("delete from sessions where member=$1", [b.id]);
      return m;
    }
    case "toggle": {
      s.allow("admin");
      s.auth(b);
      const r = await s.q.query(
        "update members set enabled=not enabled where id=$1 and site=$2 and role not in ('platform','admin') returning id",
        [b.id, site.id],
      );
      check(r.rowCount, "Üye bulunamadı.");
      await s.q.query("delete from sessions where member=$1", [b.id]);
      return r.rows[0];
    }
    case "openSite": {
      s.allow("platform", "admin");
      s.auth(b);
      if (u.role === "admin") {
        await s.q.query("select id from companies where id=$1 for update", [
          site.company,
        ]);
        await pilotQuota(s, "sites");
      }
      const company =
        u.role === "admin"
          ? site.company
          : (
              await s.q.query(
                "insert into companies(title) values($1) returning id",
                [str.parse(b.company)],
              )
            ).rows[0].id;
      const slug = z
        .string()
        .regex(/^[a-z0-9-]{3,30}$/)
        .parse(b.slug);
      const newSite = (
        await s.q.query(
          "insert into sites(company,slug,name) values($1,$2,$3) returning id",
          [company, slug, str.parse(b.name)],
        )
      ).rows[0];
      const account =
        u.role === "admin"
          ? u.account
          : (
              await s.q.query(
                "insert into accounts(login,secret) values($1,$2) returning id",
                [slug + ".admin", hash(str.min(12).parse(b.newPassword))],
              )
            ).rows[0].id;
      await s.q.query(
        "insert into members(site,role,name,account) values($1,'admin','Yönetici',$2)",
        [newSite.id, account],
      );
      await s.q.query(
        "insert into departments(site,label) values($1,'Banket')",
        [newSite.id],
      );
      s.add("audit", "recorded", {
        actor: u.id,
        action: "openSite",
        site: newSite.id,
      });
      return newSite;
    }
    default:
      return null;
  }
}
