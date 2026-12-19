interface Entry {
  id: string;
  kind: string;
  state: string;
  parent?: string | null;
  data: Record<string, unknown>;
}
interface Estimate {
  amount: number;
}
const sum = (items: number[]) => items.reduce((all, amount) => all + amount, 0);
const amount = (n: unknown) =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : 0;

export function workerOverview(
  rows: Entry[],
  estimates: Estimate[],
  now: number,
) {
  const transfers = new Set(
    rows
      .filter((r) => r.kind === "transfer" && r.state === "paid")
      .map((r) => r.parent),
  );
  const pays = rows.filter((r) => r.kind === "pay");
  return {
    applications: rows.filter(
      (r) =>
        r.kind === "application" &&
        ["pending", "reserve", "offered"].includes(r.state),
    ).length,
    offers: rows.filter(
      (r) =>
        r.kind === "offer" &&
        r.state === "sent" &&
        Number(r.data.deadline) > now,
    ).length,
    listed: rows.filter(
      (r) =>
        r.kind === "shift" &&
        r.state === "published" &&
        Number(r.data.deadline) > now,
    ).length,
    upcoming: rows.filter(
      (r) =>
        r.kind === "assignment" &&
        r.state === "active" &&
        Number(r.data.start) > now,
    ).length,
    notices: rows.filter((r) => r.kind === "notice").length,
    profile: rows.find((r) => r.kind === "profile")?.state,
    estimated: sum(estimates.map((e) => amount(e.amount))),
    approved: sum(
      pays
        .filter((r) => r.state === "approved" && !transfers.has(r.id))
        .map((r) => amount(r.data.net)),
    ),
    paid: sum(
      pays.filter((r) => transfers.has(r.id)).map((r) => amount(r.data.net)),
    ),
  };
}

export function withinQrWindow(
  start: number,
  end: number,
  now: number,
  minutes: number,
) {
  return (
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    Number.isSafeInteger(minutes) &&
    minutes >= 0 &&
    now >= start - minutes * 60_000 &&
    now <= end + minutes * 60_000
  );
}
