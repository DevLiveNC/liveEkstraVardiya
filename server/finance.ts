import { randomUUID } from "node:crypto";
import { DateTime } from "luxon";
import { z } from "zod";
import {
  Scope,
  type Row,
  type Body,
  check,
  num,
  time,
  minute,
  reason,
  seal,
  open,
  digest,
} from "./core.ts";
const positive = num.min(1);
export function compute(a: Row, h: Body, zone: string) {
  const { mode, rule, rate, currency } = a.data;
  const gross = mode === "shift" ? rate : Math.round((rate * h.payable) / 60);
  const parts = { holiday: 0, night: 0, overtime: 0 };
  const validPause =
    h.breakSource === "qr" &&
    Number.isFinite(h.breakFrom) &&
    Number.isFinite(h.breakUntil) &&
    h.breakFrom >= h.start &&
    h.breakUntil <= h.end &&
    Math.floor((h.breakUntil - h.breakFrom) / minute) === h.pause;
  for (let i = 0; i < h.payable; i++) {
    const instant = h.start + i * minute;
    const offset = validPause && instant >= h.breakFrom ? h.pause * minute : 0;
    const dt = DateTime.fromMillis(instant + offset, { zone });
    if (rule.dates.includes(dt.toISODate()) && rule.holiday) parts.holiday++;
    else if (i >= h.payable - h.over && rule.overtime) parts.overtime++;
    else if ((dt.hour >= 21 || dt.hour < 6) && rule.night) parts.night++;
  }
  const premium = Math.round(
    ((mode === "hour" ? rate / 60 : gross / Math.max(1, h.payable)) *
      (parts.holiday * rule.holiday +
        parts.night * rule.night +
        parts.overtime * rule.overtime)) /
      10000,
  );
  const total = gross + premium + rule.addition;
  return {
    gross,
    premium,
    parts,
    addition: rule.addition,
    total,
    currency,
    rounding: "HALF_UP",
    version: rule.version,
  };
}
function valid(s: Scope, pay: Row) {
  const origin = s.get("sheet", pay.parent!);
  if (s.site.policy.block)
    check(
      !s.list("dispute", origin.parent!).some((r) => r.state === "pending"),
      "Açık itiraz işleme engel.",
    );
  const bank = s
    .list("bank")
    .find((r) => r.worker === pay.worker && r.state === "approved");
  check(bank, "Onaylı test hesabı gerekiyor.");
  return bank;
}
const lines = (s: Scope, batch: Row) =>
  s.list("transfer").filter((t) => t.data.batch === batch.id);
function group(s: Scope, period: Row, pays: Row[]) {
  check(pays.length, "Aktarılabilir satır bulunamadı.");
  const batch = s.add(
    "batch",
    "preparing",
    {
      by: s.user.account,
      count: pays.length,
      total: pays.reduce((n, r) => n + r.data.net, 0),
      currency: "TRY",
      label: period.data.label,
    },
    period,
  );
  for (const p of pays) {
    const bank = valid(s, p);
    s.add(
      "transfer",
      "preparing",
      {
        batch: batch.id,
        ref: "SIM-" + randomUUID(),
        amount: p.data.net,
        currency: p.data.currency,
        key: randomUUID(),
        cipher: bank.data.cipher,
        masked: bank.data.masked,
      },
      p,
    );
  }
  return batch;
}
export const bankHeader = "company,site,reference,amount,currency,status";
export const ledgerHeader = "pay,deduction,employerExtra";
function parseCSV(input: unknown, header: string) {
  const rows = z
    .string()
    .trim()
    .max(512000)
    .parse(input)
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  check(
    rows.shift() === header && rows.length > 0 && rows.length <= 1000,
    "CSV başlıklarını ve satır sayısını kontrol edin.",
  );
  return rows.map((line) => {
    const fields = line.trim().split(",");
    check(fields.length === header.split(",").length, "CSV satırı hatalı.");
    return fields;
  });
}
export function csv(s: Scope, b: Body) {
  check(
    ["slip", "receipt", "ledger", "out", "result"].includes(b.type),
    "Bilinmeyen dışa aktarma.",
    400,
  );
  if (b.type === "receipt") {
    s.allow("worker");
    const p = s.get("pay", z.uuid().parse(b.id));
    const t = s.list("transfer", p.id).find((row) => row.state === "paid");
    check(t, "Sentetik ödeme sonucu henüz doğrulanmadı.", 409);
    return [
      "type,reference,currency,net,confirmed_utc",
      "TEST," +
        t.data.ref +
        "," +
        t.data.currency +
        "," +
        t.data.amount +
        "," +
        new Date(t.data.processed).toISOString(),
    ].join("\n");
  }
  if (b.type === "slip") {
    s.allow("worker", "prepare", "approve");
    const p = s.get("pay", b.id);
    const d = p.data;
    return [
      "pay,currency,gross,premium,addition,deduction,net,reference,status",
      [
        p.id,
        d.currency,
        d.gross,
        d.premium,
        d.addition,
        d.deduction,
        d.net,
        ...((t) => [t?.data.ref, t?.state ?? p.state])(
          s.list("transfer", p.id).find((t) => t.state !== "retry"),
        ),
      ].join(","),
    ].join("\n");
  }
  s.allow("prepare");
  if (b.type === "ledger") {
    const period = s.get("period", b.id);
    return [
      ledgerHeader,
      ...s
        .list("pay")
        .filter((p) => p.data.period === period.id)
        .map((p) => p.id + ",,"),
    ].join("\n");
  }
  const batch = s.get("batch", b.id, ["approved", "sent", "review", "settled"]);
  const result = b.type === "result";
  return [
    result ? bankHeader : "company,site,reference,amount,currency,account,key",
    ...lines(s, batch).map((t) =>
      [
        s.site.company,
        s.site.id,
        t.data.ref,
        t.data.amount,
        t.data.currency,
        ...(result ? ["OK"] : [open(t.data.cipher), t.data.key]),
      ].join(","),
    ),
  ].join("\n");
}
export function finance(s: Scope, b: Body) {
  const { site, user: u } = s;
  switch (b.action) {
    case "account": {
      s.allow("worker");
      s.auth(b);
      const account = z
        .string()
        .regex(/^TEST[A-Z0-9]{6,24}$/)
        .parse(b.account);
      const prior = s.list("bank").find((r) => r.worker === u.id);
      const next = {
          masked: "TEST •••• " + account.slice(-4),
          cipher: seal(account),
        },
        state = site.policy.accountApproval ? "pending" : "approved";
      for (const t of s
        .list("transfer")
        .filter(
          (r) =>
            r.worker === u.id && ["preparing", "approved"].includes(r.state),
        )) {
        const batch = s.get("batch", t.data.batch);
        s.update(batch, "preparing");
        for (const x of lines(s, batch))
          s.update(x, "preparing", x.worker === u.id ? next : {});
      }
      return prior
        ? s.update(prior, state, next)
        : s.add("bank", state, next, undefined, u.id);
    }
    case "verifyBank": {
      s.allow("approve");
      s.auth(b);
      return s.update(s.get("bank", b.id, ["pending"]), "approved", {
        by: u.id,
      });
    }
    case "rule": {
      s.allow("admin");
      s.auth(b);
      const data = z
        .object({
          holiday: num.max(50000),
          night: num.max(50000),
          overtime: num.max(50000),
          addition: num,
          dates: z.array(z.iso.date()).max(366),
        })
        .parse(b);
      return s.add("rule", "active", {
        ...data,
        since: time(b.since, site.zone),
        version: s.list("rule").length + 1,
      });
    }
    case "period": {
      s.allow("prepare");
      s.auth(b);
      const start = time(b.start, site.zone),
        end = time(b.end, site.zone);
      check(
        end > start &&
          !s
            .list("period")
            .some((r) => r.data.start < end && r.data.end > start),
        "Dönem aralığı geçersiz veya çakışıyor.",
      );
      const period = s.add("period", "draft", {
        start,
        end,
        label: z.string().min(2).max(64).parse(b.label),
        preparers: [u.account],
      });
      let count = 0;
      for (const h of s.list("sheet").filter((r) => r.state === "approved")) {
        const a = s.get("assignment", h.parent!);
        if (
          a.data.start < start ||
          a.data.start >= end ||
          s.list("pay", h.id).length
        )
          continue;
        if (site.policy.block)
          check(
            !s.list("dispute", a.id).some((r) => r.state === "pending"),
            "Önce açık itirazı sonuçlandırın.",
          );
        s.add(
          "pay",
          "estimate",
          {
            ...compute(a, h.data, site.zone),
            period: period.id,
            title: a.data.title,
            start: a.data.start,
            end: a.data.end,
            minutes: h.data.payable,
          },
          h,
        );
        count++;
      }
      check(count, "Bu dönemde uygun onaylı puantaj yok.");
      return period;
    }
    case "ledger": {
      s.allow("prepare");
      s.auth(b);
      const period = s.get("period", b.id, ["draft", "review"]);
      const seen = new Set();
      for (const [id, deduction, employerExtra] of parseCSV(
        b.csv,
        ledgerHeader,
      )) {
        const p = s.get("pay", id, ["estimate", "verified"]);
        check(
          p.data.period === period.id && !seen.has(id),
          "Dönem veya satır hatalı.",
        );
        seen.add(id);
        const cents = z.string().regex(/^\d{1,9}$/);
        const cut = num.parse(cents.parse(deduction)),
          cost = num.parse(cents.parse(employerExtra));
        const net = positive.parse(p.data.total - cut);
        s.update(p, "verified", {
          deduction: cut,
          net,
          cost: p.data.total + cost,
          employerExtra: cost,
        });
      }
      return s.update(period, "review", {
        preparers: [...new Set([...(period.data.preparers ?? []), u.account])],
      });
    }
    case "confirmPeriod": {
      s.allow("approve");
      s.auth(b);
      const period = s.get("period", b.id, ["review"]);
      check(
        !(period.data.preparers ?? []).includes(u.account),
        "Hazırladığınız dönemi onaylayamazsınız.",
        403,
      );
      const pays = s.list("pay").filter((p) => p.data.period === period.id);
      for (const p of pays) {
        check(p.state === "verified", "Kesinti doğrulaması eksik.");
        valid(s, p);
        s.update(p, "approved");
      }
      return s.update(period, "approved", { by: u.id });
    }
    case "batch": {
      s.allow("prepare");
      s.auth(b);
      const period = s.get("period", b.id, ["approved"]);
      const pays = s
        .list("pay")
        .filter(
          (p) =>
            p.data.period === period.id && !s.list("transfer", p.id).length,
        );
      return group(s, period, pays);
    }
    case "approveBatch":
    case "send": {
      const approving = b.action === "approveBatch";
      s.allow(approving ? "approve" : "prepare");
      s.auth(b);
      const batch = s.get("batch", b.id, [
        approving ? "preparing" : "approved",
      ]);
      if (approving)
        check(
          batch.data.by !== u.account,
          "Hazırladığınız grubu onaylayamazsınız.",
          403,
        );
      const state = approving ? "approved" : "sent";
      for (const t of lines(s, batch)) {
        const p = s.get("pay", t.parent!, ["approved"]),
          bank = valid(s, p);
        check(
          bank.data.cipher === t.data.cipher && t.data.amount === p.data.net,
          "Hesap veya ödeme değişti.",
        );
        s.update(t, state);
      }
      return s.update(
        batch,
        state,
        approving ? { approver: u.account } : { sentAt: s.now },
      );
    }
    case "reconcile": {
      s.allow("prepare");
      s.auth(b);
      const batch = s.get("batch", b.id, ["sent", "review", "settled"]);
      const items = lines(s, batch);
      for (const fields of parseCSV(b.csv, bankHeader)) {
        const [company, siteId, reference, amount, currency, status] = fields;
        const key = digest(batch.id + ":" + fields.join(","));
        if (s.list("result").some((r) => r.data.digest === key)) continue;
        const t = items.find((r) => r.data.ref === reference);
        const matches =
          company === site.company &&
          siteId === site.id &&
          t &&
          String(t.data.amount) === amount &&
          t.data.currency === currency &&
          ["OK", "FAIL"].includes(status);
        const state = matches
          ? status === "OK"
            ? "paid"
            : "failed"
          : "review";
        const canEdit = t && ["sent", "review"].includes(t.state);
        s.add(
          "result",
          canEdit || t?.state === state ? state : "review",
          {
            digest: key,
            reference: t?.data.ref ?? "Eşleşmedi",
            batch: batch.id,
          },
          batch,
        );
        if (canEdit) {
          s.update(t, state, { processed: s.now });
          if (state === "paid")
            s.notify(t, "Test bankası ödeme sonucunu doğruladı.");
        }
      }
      return s.update(
        batch,
        items.every((t) => ["paid", "failed", "retry"].includes(t.state))
          ? "settled"
          : "review",
      );
    }
    case "retry": {
      s.allow("approve");
      s.auth(b);
      const t = s.get("transfer", b.id, ["failed"]);
      return s.update(t, "retry", {
        authorized: u.id,
        reason: reason.parse(b.reason),
      });
    }
    case "regroup": {
      s.allow("prepare");
      s.auth(b);
      const t = s.get("transfer", b.id, ["retry"]),
        p = s.get("pay", t.parent!);
      check(
        s.list("transfer", p.id).every((r) => r.state === "retry") &&
          !t.data.replacement,
        "Yeniden gönderim işlendi.",
      );
      const batch = group(s, s.get("period", p.data.period, ["approved"]), [p]);
      s.update(t, "retry", { replacement: batch.id });
      return batch;
    }
    case "closePeriod": {
      s.allow("approve");
      s.auth(b);
      const r = s.get("period", b.id, ["approved"]);
      for (const p of s.list("pay").filter((p) => p.data.period === r.id))
        check(
          s.list("transfer", p.id).some((t) => t.state === "paid"),
          "Ödenmemiş kalem var.",
        );
      return s.update(r, "closed");
    }
    default:
      return null;
  }
}
