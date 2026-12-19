import { DateTime } from "luxon";
import { z } from "zod";
import { check, minute, type Row, type Scope } from "./core.ts";

const version = "rules-1";
const terms = (value: unknown) =>
  String(value ?? "")
    .toLocaleLowerCase("tr")
    .match(/[\p{L}\p{N}]+/gu)
    ?.filter((v) => v.length > 2) ?? [];
function score(
  shift: Row,
  profile: Row | undefined,
  career: Row | undefined,
  conflict: boolean,
  zone: string,
) {
  const d = shift.data;
  const weekday = DateTime.fromMillis(d.start, { zone }).weekday;
  const days: number[] = Array.isArray(career?.data.days)
    ? career.data.days
    : [];
  const skills: string[] = Array.isArray(career?.data.skills)
    ? career.data.skills
    : [];
  const word = new Set(terms(d.title));
  const skill = skills.some((skill) =>
    terms(skill).some((term) => word.has(term)),
  );
  const reasons = [];
  const warnings = [];
  let points = 0;
  if (days.includes(weekday)) {
    points += 3;
    reasons.push("Beyan edilen müsaitlik günüyle eşleşiyor.");
  } else if (days.length)
    warnings.push("Beyan edilen müsaitlik günüyle eşleşmiyor.");
  else warnings.push("Müsaitlik girilmemiş.");
  if (skill) {
    points += 2;
    reasons.push("Beyan edilen beceri, vardiya adıyla eşleşiyor.");
  }
  if (!profile || profile.state !== "approved")
    warnings.push("Profil veya İK incelemesi eksik.");
  if (conflict) warnings.push("Teyitli vardiya saatleriyle çakışma var.");
  else {
    points += 1;
    reasons.push("Görülebilen takvimde çakışma yok.");
  }
  return {
    score: points,
    reasons,
    warnings,
    confidence: days.length && skills.length ? "limited" : "insufficient",
  };
}

export async function suggestions(s: Scope, input: unknown) {
  s.allow("worker", "hr", "lead");
  const { shift } = z.object({ shift: z.uuid().optional() }).parse(input);
  if (!s.site.policy.recommendations)
    return { enabled: false, version, rows: [] };
  const now = s.now;
  const shifts = s.list("shift");
  if (s.user.role === "worker") {
    const p = s.list("profile").find((r) => r.worker === s.user.id),
      c = s
        .list("career")
        .find((r) => r.worker === s.user.id && r.state === "active");
    const reserved = (
      await s.q.query(
        `select extract(epoch from lower(span))*1000 as start,extract(epoch from upper(span))*1000 as end
       from reservations where account=$1 and upper(span)>$2 and lower(span)<$3`,
        [s.user.account, new Date(now), new Date(now + 91 * 1440 * minute)],
      )
    ).rows;
    const applications = s
      .list("application")
      .filter((r) => r.worker === s.user.id);
    const rows = shifts
      .filter(
        (r) =>
          r.state === "published" &&
          r.data.deadline > now &&
          r.data.start < now + 91 * 1440 * minute,
      )
      .map((r) => {
        const matches = score(
          r,
          p,
          c,
          reserved.some(
            (a) => r.data.start < Number(a.end) && r.data.end > Number(a.start),
          ),
          s.site.zone,
        );
        return {
          id: r.id,
          title: r.data.title,
          start: r.data.start,
          end: r.data.end,
          rate: r.data.rate,
          mode: r.data.mode,
          ...matches,
          application:
            applications.find((a) => a.parent === r.id)?.state ?? null,
        };
      })
      .sort(
        (a, b) =>
          b.score - a.score || a.start - b.start || a.id.localeCompare(b.id),
      )
      .slice(0, 8);
    return {
      enabled: true,
      version,
      rows,
      profile: p?.state ?? null,
      applications: applications.length,
    };
  }
  const visible = shifts
    .filter((r) => ["published", "full"].includes(r.state) && r.data.end > now)
    .sort((a, b) => a.data.start - b.data.start);
  const a = shift ? s.get("shift", shift) : visible[0];
  const rows = [];
  const assignments = s.list("assignment").filter((r) => r.state === "active");
  const openings = visible.slice(0, 30).map((r) => {
    const filled = assignments.filter((a) => a.parent === r.id).length;
    const pending = s
      .list("application", r.id)
      .filter((app) => app.state === "reserve").length;
    return {
      id: r.id,
      title: r.data.title,
      start: r.data.start,
      capacity: r.data.capacity,
      filled,
      open: Math.max(0, r.data.capacity - filled),
      reserve: pending,
      ...(s.user.role === "hr"
        ? {
            estimate: Math.round(
              r.data.rate *
                r.data.capacity *
                (r.data.mode === "hour"
                  ? ((r.data.end - r.data.start) / minute - r.data.break) / 60
                  : 1),
            ),
          }
        : {}),
    };
  });
  const historical = shifts.filter(
    (r) =>
      r.data.end < now &&
      r.data.end >= now - 90 * 1440 * minute &&
      ["full", "published", "closed"].includes(r.state),
  );
  const plan =
    historical.length >= 3
      ? {
          sample: historical.length,
          avgCapacity: Math.round(
            historical.reduce((n, r) => n + r.data.capacity, 0) /
              historical.length,
          ),
          suggestedOpenings: openings.filter((r) => r.open > 0).length,
        }
      : null;
  if (a) {
    check(
      s.user.role !== "lead" || a.dept === s.user.dept,
      "Departman erişimi yok.",
      404,
    );
    const candidates = s
      .list("application", a.id)
      .filter((r) => ["pending", "reserve", "offered"].includes(r.state));
    for (const candidate of candidates) {
      // Lead dashboard includes aggregate coverage only; private applicant identities remain HR-only.
      if (s.user.role !== "hr") break;
      const profile = s
        .list("profile")
        .find((p) => p.worker === candidate.worker);
      const c = s
        .list("career")
        .find(
          (r) =>
            r.worker === candidate.worker &&
            r.state === "active" &&
            r.data.visibility === "application",
        );
      const conflict = assignments.some(
        (x) =>
          x.worker === candidate.worker &&
          x.data.start < a.data.end &&
          x.data.end > a.data.start,
      );
      rows.push({
        id: candidate.id,
        title: profile?.data.name ?? "Aday",
        state: candidate.state,
        ...score(a, profile, c, conflict, s.site.zone),
      });
    }
  }
  return {
    enabled: true,
    version,
    rows: rows
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
      .slice(0, 30),
    openings,
    activeShift: a?.id ?? null,
    plan,
  };
}
