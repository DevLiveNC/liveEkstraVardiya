import { z } from "zod";
import { check, minute, type Body, type Scope } from "./core.ts";

export const pilotLimits = {
  starter: { members: 20, sites: 2 },
  pilot: { members: 200, sites: 10 },
};
type PilotTier = keyof typeof pilotLimits;
export async function pilotQuotaFor(
  q: Scope["q"],
  site: string,
  target: "members" | "sites",
) {
  const row = (
    await q.query(
      `select s.pilot_tier,
      case when $2='members' then (select count(*)::int from members where site=s.id)
           else (select count(*)::int from sites where company=s.company) end as total
       from sites s where s.id=$1`,
      [site, target],
    )
  ).rows[0];
  const bound = pilotLimits[row.pilot_tier as PilotTier][target];
  check(row.total < bound, "Sentetik pilot paket sınırı doldu.");
}

export const pilotQuota = (s: Scope, target: "members" | "sites") =>
  pilotQuotaFor(s.q, s.site.id, target);
const errorClasses = new Map<string, { count: number; last: string }>();
export function classifyError(status: number) {
  if (status < 400) return;
  const key =
    status >= 500
      ? "server"
      : status === 403
        ? "permission"
        : status === 429
          ? "rateLimit"
          : "invalidRequest";
  const old = errorClasses.get(key);
  errorClasses.set(key, {
    count: (old?.count ?? 0) + 1,
    last: new Date().toISOString(),
  });
}
export async function platformOverview(s: Scope, raw: unknown) {
  s.allow("platform");
  const input = z
    .object({ page: z.coerce.number().int().min(0).max(5000).default(0) })
    .parse(raw);
  const started = performance.now();
  const sites = (
    await s.q.query(
      `select s.id,s.slug,s.name,c.title as company,s.pilot_tier as tier,
      coalesce((s.policy->>'recommendations')::boolean,false) as recommendations,
      m.members,sh.shifts,ch.support
     from sites s join companies c on c.id=s.company
     cross join lateral (select count(*)::int members from members m where m.site=s.id and m.enabled) m
     cross join lateral (select count(*)::int shifts from records r where r.site=s.id and r.kind='shift' and r.state in ('published','full')) sh
     cross join lateral (select count(*)::int support from staff_conversations c where c.site=s.id and c.context is null) ch
     order by s.slug limit 20 offset $1`,
      [20 * input.page],
    )
  ).rows;
  const dbMs = Math.round(performance.now() - started);
  const counts = (
    await s.q.query(`select (select count(*)::int from sites) as sites,
    (select count(*)::int from companies) as companies,
    (select count(*)::int from outbox where captured is null) as "deliveryPending",
    (select count(*)::int from outbox where captured is null and failures>=6) as "deliveryExhausted"`)
  ).rows[0];
  const requests = (
    await s.q.query(
      "select id,sample_name,category,facility_count,created,reviewed from pilot_demo_requests order by created desc limit 25",
    )
  ).rows;
  const notices = (
    await s.q.query(
      "select id,site,body,created,expires from platform_bulletins order by created desc limit 10",
    )
  ).rows;
  return {
    sites,
    counts,
    requests,
    notices,
    limits: pilotLimits,
    health: {
      db: "ready",
      dbMs,
      errors: Object.fromEntries(errorClasses),
      delivery: "local-only",
      bank: "synthetic",
      external: false,
    },
    page: input.page,
  };
}
export async function platformBulletins(s: Scope) {
  return (
    await s.q.query(
      "select id,body from platform_bulletins where (site=$1 or site is null) and expires>$2 order by created desc limit 3",
      [s.site.id, new Date(s.now)],
    )
  ).rows;
}
export async function platformAction(s: Scope, b: Body) {
  s.allow("platform");
  s.auth(b);
  switch (b.action) {
    case "platformTier": {
      const row = (
        await s.q.query(
          "update sites set pilot_tier=$2 where id=$1 returning id",
          [z.uuid().parse(b.id), z.enum(["starter", "pilot"]).parse(b.tier)],
        )
      ).rows[0];
      check(row, "Tesis bulunamadı.", 404);
      s.add("audit", "recorded", {
        action: b.action,
        actor: s.user.id,
        target: row.id,
      });
      return row;
    }
    case "platformReview": {
      const row = (
        await s.q.query(
          "update pilot_demo_requests set reviewed=coalesce(reviewed,now()) where id=$1 returning id",
          [z.uuid().parse(b.id)],
        )
      ).rows[0];
      check(row, "Pilot başvurusu bulunamadı.", 404);
      s.add("audit", "recorded", {
        action: b.action,
        actor: s.user.id,
        target: row.id,
      });
      return row;
    }
    case "platformBulletin": {
      const target = b.site ? z.uuid().parse(b.site) : null;
      if (target)
        check(
          (await s.q.query("select 1 from sites where id=$1", [target]))
            .rowCount,
          "Tesis bulunamadı.",
          404,
        );
      const content = z.string().trim().min(8).max(320).parse(b.body);
      const duration = z.coerce.number().int().min(1).max(7).parse(b.days);
      const row = (
        await s.q.query(
          "insert into platform_bulletins(site,author,body,expires) values($1,$2,$3,$4) returning id",
          [
            target,
            s.user.id,
            content,
            new Date(s.now + duration * 1440 * minute),
          ],
        )
      ).rows[0];
      s.add("audit", "recorded", {
        action: b.action,
        actor: s.user.id,
        target: row.id,
      });
      return row;
    }
  }
}

export const platformActions = new Set([
  "platformTier",
  "platformReview",
  "platformBulletin",
]);
