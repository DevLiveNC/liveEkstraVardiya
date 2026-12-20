import { z } from "zod";
import QRCode from "qrcode";
import type { PoolClient } from "pg";
import {
  Scope,
  type Row,
  type Body,
  type Member,
  type Site,
  defaultPolicy,
  check,
  sign,
  digest,
  num,
  time,
  minute,
  reason,
  str,
} from "./core.ts";
import { eligible } from "./work.ts";

export async function kiosk(s: Scope) {
  s.allow("gate");
  const expires = s.now + 30000;
  const content = [
    s.site.id,
    digest(s.site.gate).slice(0, 12),
    s.user.session,
    expires,
  ].join(".");
  const code = content + "." + sign(content);
  return {
    issued: s.now,
    expires,
    code,
    image: await QRCode.toDataURL(code, {
      width: 650,
      margin: 4,
      errorCorrectionLevel: "M",
    }),
  };
}
async function scan(s: Scope, code: string) {
  const [site, gate, session, expires, sig, extra] = str.parse(code).split(".");
  check(
    !extra && sig === sign([site, gate, session, expires].join(".")),
    "Geçersiz kapı kodu.",
  );
  check(
    site === s.site.id && gate === digest(s.site.gate).slice(0, 12),
    "Bu QR başka bir tesise veya kapıya ait.",
  );
  check(+expires > s.now, "QR süresi doldu. Güncel kodu okutun.");
  check(
    (
      await s.q.query(
        "select 1 from sessions s join members m on s.member=m.id where m.site=$1 and m.role='gate' and m.enabled and token=$2 and expires>now()",
        [site, session],
      )
    ).rowCount,
    "Kapı oturumu kapatıldı.",
  );
}
function minutes(a: Row, start: number, end: number, pause: number) {
  const actual = Math.floor((end - start) / minute);
  check(
    actual >= 0 && actual <= 24 * 60 && pause <= actual,
    "Çıkış veya mola süresi hatalı.",
  );
  const payable = actual - pause,
    over = Math.max(
      0,
      payable - Math.floor((a.data.end - a.data.start) / minute) + a.data.break,
    );
  return { start, end, actual, pause, payable, over };
}
function record(s: Scope, a: Row, dir: string, at: number, source: string) {
  const events = s.list("event", a.id);
  check(!events.some((r) => r.state === dir), "Bu işlem zaten kayıtlı.");
  const entry = events.find((r) => r.state === "in");
  check(dir === "in" || entry, "Giriş kaydı bulunamadı.");
  const sheet = s.list("sheet", a.id)[0];
  const breakStart = events.find((r) => r.state === "breakStart");
  const breakEnd = events.find((r) => r.state === "breakEnd");
  if (dir === "breakStart" || dir === "breakEnd") {
    check(
      sheet && entry && !sheet.data.rawOut && entry.data.at <= at,
      "Mola için açık bir giriş kaydı gerekiyor.",
    );
    check(
      dir === "breakStart" || (breakStart && at >= breakStart.data.at),
      "Önce molayı başlatın.",
    );
    return s.add("event", dir, { at, source }, a);
  }
  if (dir === "in")
    s.add(
      "sheet",
      "inside",
      { rawIn: at, flag: at > a.data.start ? "Geç giriş" : "" },
      a,
    );
  else {
    check(sheet && entry && entry.data.at <= at, "Çıkış girişten önce olamaz.");
    check(
      !breakStart || (breakEnd && at >= breakEnd.data.at),
      "Çıkıştan önce açık molayı bitirin.",
    );
    const pause =
      breakStart && breakEnd
        ? Math.floor((breakEnd.data.at - breakStart.data.at) / minute)
        : Math.floor((at - entry.data.at) / minute) < a.data.break
          ? 0
          : a.data.break;
    const times = minutes(a, entry.data.at, at, pause);
    const flag = [
      sheet.data.flag,
      at < a.data.end ? "Erken çıkış" : "",
      times.over ? "Fazla mesai" : "",
      pause !== a.data.break ? "Mola uyuşmazlığı" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    s.update(sheet, flag ? "review" : "waiting", {
      ...times,
      breakSource: breakStart ? "qr" : "planned",
      ...(breakStart && breakEnd
        ? { breakFrom: breakStart.data.at, breakUntil: breakEnd.data.at }
        : {}),
      rawOut: at,
      flag,
    });
  }
  return s.add("event", dir, { at, source }, a);
}
/**
 * A scan coordinates with other writes through the site lock, but concurrent
 * scans on separate assignments share that lock. The assignment lock provides
 * atomic replay and composes with the existing unique event/sheet indexes.
 * Every business rule remains in attendance() and record().
 */
export async function scanAssignment(
  q: PoolClient,
  user: Member,
  body: Body,
  now: number,
) {
  check(user.role === "worker", "Bu işlem için yetkiniz yok.", 403);
  const id = z.uuid().parse(body.id);
  const site: Site | undefined = (
    await q.query("select * from sites where id=$1 for share", [user.site])
  ).rows[0];
  check(site, "Tesis bulunamadı.", 404);
  site.policy = { ...defaultPolicy, ...site.policy };

  const a: Row | undefined = (
    await q.query(
      `select r.id,r.dept,r.worker,r.parent,r.kind,r.state,r.data,r.created
       from records r join members m on m.site=r.site and m.id=r.worker
       where r.site=$1 and r.id=$2 and r.worker=$3 and r.kind='assignment'
         and m.enabled and m.role='worker'
       for no key update of r`,
      [site.id, id, user.id],
    )
  ).rows[0];
  check(a, "Kayıt bulunamadı.", 404);
  // Do not wait on a session row while waiting on the site row: account-disable
  // holds the site first and then clears sessions. Recheck after locking.
  check(
    (
      await q.query(
        "select 1 from sessions where token=$1 and member=$2 and expires>now()",
        [user.session, user.id],
      )
    ).rowCount,
    "Lütfen tekrar oturum açın.",
    401,
  );

  // Deliberately separate from the lock query: after a queued retry acquires
  // the lock, READ COMMITTED must see events committed by the previous scan.
  const relevant: Row[] = (
    await q.query(
      `select id,dept,worker,parent,kind,state,data,created from records
       where site=$1 and parent=$2 and worker=$3 and kind in ('event','sheet')
       union all
       select id,dept,worker,parent,kind,state,data,created from records
       where site=$1 and worker=$3 and $4 and kind in ('profile','document')
       order by created,id`,
      [site.id, id, user.id, body.dir === "in"],
    )
  ).rows;
  const scope = new Scope(q, site, user, [a, ...relevant], now);
  const result = await attendance(scope, body);
  check(result, "İşlem bulunamadı.", 404);
  await scope.flush();
  return { id: result.id };
}

export async function attendance(s: Scope, b: Body) {
  switch (b.action) {
    case "scan": {
      s.allow("worker");
      const a = s.get("assignment", b.id, ["active"]),
        dir = z.enum(["in", "out", "breakStart", "breakEnd"]).parse(b.dir);
      const prior = s.list("event", a.id).find((r) => r.state === dir);
      if (prior) return prior;
      await scan(s, b.code);
      if (dir === "in") eligible(s, a.worker!, a);
      const window = s.site.policy.window * minute;
      check(
        s.now >= a.data.start - window && s.now <= a.data.end + window,
        "İzin verilen saat aralığının dışındasınız.",
      );
      return record(s, a, dir, s.now, "qr");
    }
    case "exception": {
      s.allow("gate", "lead");
      const a = s.get("assignment", b.id, ["active"]),
        at = time(b.at, s.site.zone);
      check(
        at <= s.now &&
          at >= a.data.start - 8 * 60 * minute &&
          at <= a.data.end + 8 * 60 * minute,
        "Gerçekleşen saat geçersiz.",
      );
      return s.add(
        "exception",
        "pending",
        {
          at,
          dir: z.enum(["in", "out"]).parse(b.dir),
          reason: reason.parse(b.reason),
          by: s.user.id,
        },
        a,
      );
    }
    case "resolveException": {
      s.allow("lead", "hr");
      const r = s.get("exception", b.id, ["pending"]),
        a = s.get("assignment", r.parent!, ["active"]);
      check(r.data.by !== s.user.id, "Başka bir yetkili incelemeli.");
      if (b.approve) {
        if (r.data.dir === "in") eligible(s, a.worker!, a);
        record(s, a, r.data.dir, r.data.at, "exception");
      }
      return s.update(r, b.approve ? "approved" : "rejected", {
        reviewer: s.user.id,
      });
    }
    case "correct":
    case "approveSheet": {
      s.allow("lead");
      const r = s.get("sheet", b.id),
        a = s.get("assignment", r.parent!);
      check(
        r.data.rawIn && r.data.rawOut,
        "Eksik giriş veya çıkışı önce istisna kaydıyla tamamlayın.",
      );
      check(
        !s.list("exception", a.id).some((r) => r.state === "pending"),
        "Açık istisna kaydı var.",
      );
      if (b.action === "approveSheet") {
        check(["review", "waiting"].includes(r.state), "Satır zaten onaylı.");
        if (r.data.flag) reason.parse(b.reason);
        check(
          r.data.payable > 0 || a.data.mode === "shift",
          "Ücretlendirilebilir dakika yok.",
        );
        s.update(r, "approved", { approvedBy: s.user.id, approvedAt: s.now });
        s.notify(r, "Puantajınız onaylandı.");
        return r;
      }
      const start = time(b.start, s.site.zone),
        end = time(b.end, s.site.zone);
      check(
        start >= a.data.start - 8 * 60 * minute &&
          end <= a.data.end + 8 * 60 * minute &&
          end <= s.now,
        "Düzeltme saatlerini kontrol edin.",
      );
      const patch = minutes(a, start, end, num.parse(b.pause));
      const previous = r.data;
      const payment = s.list("pay", r.id)[0];
      if (payment) {
        const difference = s.add(
          "difference",
          "pending",
          { previous, patch, reason: reason.parse(b.reason), by: s.user.id },
          payment,
        );
        s.notify(difference, "Kesinleşmiş süre için fark incelemesi açıldı.");
        return difference;
      }
      s.update(r, "review", { ...patch, flag: "Düzeltildi" });
      const change = s.add(
        "change",
        "recorded",
        { previous, patch, by: s.user.id, reason: reason.parse(b.reason) },
        r,
      );
      s.notify(change, "Puantajınız güncellendi: " + b.reason);
      return change;
    }
    case "dispute": {
      s.allow("worker");
      const a = s.get("assignment", b.id);
      check(
        !s.list("dispute", a.id).some((d) => d.state === "pending"),
        "Açık itirazınız var.",
      );
      const sheet = s.list("sheet", a.id)[0];
      if (sheet && s.site.policy.block) {
        const pay = s.list("pay", sheet.id)[0];
        if (pay)
          for (const tr of s
            .list("transfer", pay.id)
            .filter((r) => r.state === "approved")) {
            const group = s.get("batch", tr.data.batch);
            s.update(group, "preparing");
            for (const x of s
              .list("transfer")
              .filter((x) => x.data.batch === group.id))
              s.update(x, "preparing");
          }
      }
      return s.add("dispute", "pending", { reason: reason.parse(b.reason) }, a);
    }
    case "resolveDispute": {
      s.allow("hr");
      const r = s.get("dispute", b.id, ["pending"]);
      s.update(r, "resolved", {
        response: reason.parse(b.reason),
        by: s.user.id,
      });
      s.notify(r, "İtirazınız yanıtlandı: " + b.reason);
      return r;
    }
    default:
      return null;
  }
}
