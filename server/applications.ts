import { z } from "zod";
import { type Scope } from "./core.ts";
const actions = [
  "apply",
  "decide",
  "respond",
  "withdrawApplication",
  "expire",
  "cancel",
  "absent",
] as const;

export function workerApplication(s: Scope, id: string) {
  s.allow("worker");
  const application = s.get("application", z.uuid().parse(id));
  const shift = s.get("shift", application.parent!);
  const offers = s.list("offer", application.id);
  const ids = new Set([
    application.id,
    ...offers.map((r) => r.id),
    ...s
      .list("assignment", shift.id)
      .filter((r) => r.worker === s.user.id)
      .map((r) => r.id),
  ]);
  const history = s
    .list("audit")
    .filter(
      (r) => r.parent && ids.has(r.parent) && actions.includes(r.data.action),
    )
    .map((r) => ({ id: r.id, at: r.created, action: r.data.action }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  return {
    id: application.id,
    state: application.state,
    created: application.created,
    title: shift.data.title,
    venue: shift.data.venue,
    start: shift.data.start,
    end: shift.data.end,
    canWithdraw:
      ["pending", "reserve", "offered"].includes(application.state) &&
      shift.data.start > s.now,
    offers: offers.map((r) => ({
      id: r.id,
      state:
        r.state === "sent" && r.data.deadline <= s.now ? "expired" : r.state,
      deadline: r.data.deadline,
      title: r.data.terms.title,
      rate: r.data.terms.rate,
      mode: r.data.terms.mode,
    })),
    history,
  };
}
