import { DateTime } from "luxon";
import { z } from "zod";
import { check, type Scope } from "./core.ts";
import { compute } from "./finance.ts";
const inputSchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

export function workerEarnings(s: Scope, query: unknown) {
  s.allow("worker");
  const input = inputSchema.parse(query),
    local = DateTime.fromMillis(s.now, { zone: s.site.zone });
  const from = input.from
    ? DateTime.fromISO(input.from, { zone: s.site.zone })
    : local.startOf("month");
  const to = input.to
    ? DateTime.fromISO(input.to, { zone: s.site.zone })
    : local.endOf("month").startOf("day");
  check(
    from.isValid &&
      to.isValid &&
      to >= from &&
      to.diff(from, "days").days <= 366,
    "Geçerli ve en fazla 367 günlük bir aralık seçin.",
    400,
  );
  const end = to.plus({ days: 1 });
  const within = (t: number) => t >= from.toMillis() && t < end.toMillis();
  const owned = (kind: string) =>
    s.list(kind).filter((r) => r.worker === s.user.id);
  const pay = owned("pay");
  const transfers = owned("transfer");
  const payouts = pay
    .filter((r) => within(r.data.start))
    .map((r) => {
      const history = transfers
        .filter((t) => t.parent === r.id)
        .sort((a, b) => a.created.getTime() - b.created.getTime());
      const current = history.find((t) => t.state === "paid") ?? history.at(-1);
      const status = current
        ? current.state === "paid"
          ? "paid"
          : current.state === "failed"
            ? "failed"
            : "pending"
        : r.state === "approved"
          ? "approved"
          : r.state === "estimate"
            ? "estimate"
            : "pending";
      const d = r.data;
      return {
        id: r.id,
        title: d.title,
        start: d.start,
        end: d.end,
        minutes: d.minutes,
        gross: d.gross,
        premium: d.premium,
        addition: d.addition,
        deduction: d.deduction,
        net: d.net,
        currency: d.currency,
        version: d.version,
        amount: d.net ?? d.total,
        status,
        receipt: status === "paid",
        history: history.map((t) => ({
          reference: t.data.ref,
          status: t.state,
          at: t.data.processed ?? t.created,
        })),
      };
    });
  const billed = new Set(pay.map((r) => r.parent));
  const assignments = new Map(owned("assignment").map((r) => [r.id, r]));
  for (const sheet of owned("sheet")) {
    if (!sheet.data.rawOut || billed.has(sheet.id)) continue;
    const a = assignments.get(sheet.parent!);
    if (!a || !within(a.data.start)) continue;
    const d = compute(a, sheet.data, s.site.zone);
    payouts.push({
      id: sheet.id,
      title: a.data.title,
      start: a.data.start,
      end: a.data.end,
      minutes: sheet.data.payable,
      gross: d.gross,
      premium: d.premium,
      addition: d.addition,
      deduction: null,
      net: null,
      currency: d.currency,
      version: d.version,
      amount: d.total,
      status: "estimate",
      receipt: false,
      history: [],
    });
  }
  const totals = { estimate: 0, approved: 0, pending: 0, paid: 0, failed: 0 };
  for (const r of payouts) totals[r.status as keyof typeof totals] += r.amount;
  return {
    from: from.toISODate(),
    to: to.toISODate(),
    totals,
    rows: payouts.sort((a, b) => b.start - a.start),
  };
}
