import { DateTime } from "luxon";
import { z } from "zod";
import { check, minute, str, time, type Body, type Scope } from "./core.ts";
import { workforce } from "./work.ts";

export async function planRequest(s: Scope, b: Body) {
  s.allow("lead", "hr");
  const repeat = z.coerce
    .number()
    .int()
    .min(1)
    .max(12)
    .parse(b.repeat ?? 1);
  const interval = z.coerce
    .number()
    .int()
    .refine((v) => v === 1 || v === 7)
    .parse(b.interval ?? 7);
  let recipe: Body = b;
  if (b.template) {
    const template = s.get("request", z.uuid().parse(b.template));
    const shifts = s.list("shift", template.id);
    check(shifts.length, "Şablona dönüştürülecek pozisyon yok.");
    recipe = {
      ...template.data,
      ...b,
      dept: template.dept,
      positions: shifts.map((r) => ({
        title: r.data.title,
        capacity: r.data.capacity,
        rate: r.data.rate,
        mode: r.data.mode,
        document: r.data.document,
        experience: r.data.experience,
      })),
    };
  }
  const start = time(recipe.start, s.site.zone),
    end = time(recipe.end, s.site.zone),
    deadline = time(recipe.deadline, s.site.zone);
  check(
    await s.q
      .query("select 1 from departments where site=$1 and id=$2", [
        s.site.id,
        s.user.dept ?? z.uuid().parse(recipe.dept),
      ])
      .then((result) => result.rowCount),
    "Departman bulunamadı.",
    404,
  );
  const dates = Array.from({ length: repeat }, (_, i) =>
    [start, end, deadline].map((t) =>
      DateTime.fromMillis(t, { zone: s.site.zone })
        .plus({ days: i * interval })
        .toMillis(),
    ),
  );
  check(
    dates.every(
      ([a, b, c]) => c > s.now && c <= a && b > a && b - a <= 1440 * minute,
    ),
    "Tarih aralığı veya tekrar geçersiz.",
  );
  check(
    dates.at(-1)![1] <=
      DateTime.fromMillis(s.now, { zone: s.site.zone })
        .plus({ months: 12 })
        .toMillis(),
    "Bir yıldan ileriye plan yapılamaz.",
  );
  const output = [];
  for (const [a, b, c] of dates) {
    const request = await workforce(s, {
      ...recipe,
      action: "request",
      start: new Date(a).toISOString(),
      end: new Date(b).toISOString(),
      deadline: new Date(c).toISOString(),
    });
    check(request, "Taslak oluşturulamadı.");
    output.push(request.id);
    s.audit("planRequest", request);
  }
  return { id: output[0], requests: output, venue: str.parse(recipe.venue) };
}

export function previewPublication(s: Scope, id: string) {
  s.allow("lead", "hr");
  const req = s.get("request", z.uuid().parse(id), ["draft", "pending"]);
  const positions = s.list("shift", req.id).map((r) => ({
    id: r.id,
    title: str.parse(r.data.title),
    start: r.data.start,
    end: r.data.end,
    deadline: r.data.deadline,
    capacity: r.data.capacity,
    forecast:
      r.data.capacity *
      r.data.rate *
      (r.data.mode === "hour"
        ? ((r.data.end - r.data.start) / minute - r.data.break) / 60
        : 1),
  }));
  const forecast = positions.reduce((n, r) => n + r.forecast, 0);
  const issue = !positions.length
    ? "Bu talepte yayınlanacak pozisyon yok."
    : positions.some((p) => p.deadline <= s.now)
      ? "Son başvuru tarihi geçti. Açık bir tarih ile talebi şablondan çoğaltın."
      : forecast > req.data.budget
        ? "Talep bütçesi temel ücreti karşılamıyor."
        : null;
  return {
    positions,
    forecast: Math.round(forecast),
    budget: req.data.budget,
    ready: !issue,
    issue,
    approvalRequired: Boolean(s.site.policy.approval),
  };
}
