import { DateTime } from "luxon";
import type { PoolClient } from "pg";
import { z } from "zod";
import { check, type Member } from "./core.ts";

const day = z.iso.date();
const scope = z.object({
  from: day.optional(),
  to: day.optional(),
  department: z.uuid().optional(),
});

export async function hotelOverview(
  q: PoolClient,
  user: Member,
  query: unknown,
  now: number,
) {
  check(
    ["admin", "lead", "hr"].includes(user.role),
    "Bu işlem için yetkiniz yok.",
    403,
  );
  const input = scope.parse(query);
  const site = (
    await q.query(
      "select s.name,s.zone,c.title as company from sites s join companies c on c.id=s.company where s.id=$1",
      [user.site],
    )
  ).rows[0];
  check(site, "Tesis bulunamadı.", 404);
  const localToday = DateTime.fromMillis(now, { zone: site.zone }).toISODate()!;
  const from = DateTime.fromISO(input.from ?? localToday, { zone: site.zone });
  const to = DateTime.fromISO(input.to ?? input.from ?? localToday, {
    zone: site.zone,
  });
  const end = to.plus({ days: 1 });
  check(
    from.isValid &&
      to.isValid &&
      to >= from &&
      to.diff(from, "days").days <= 90,
    "En fazla 91 günlük geçerli bir tarih aralığı seçin.",
    400,
  );
  const ownDepartment = user.role === "lead" ? user.dept : null;
  if (user.role === "lead") {
    check(ownDepartment, "Departman oturumu yok.", 403);
    check(
      !input.department || ownDepartment === input.department,
      "Departmana erişim yok.",
      404,
    );
  }
  const department = ownDepartment ?? input.department ?? null;
  if (department)
    check(
      (
        await q.query("select 1 from departments where site=$1 and id=$2", [
          user.site,
          department,
        ])
      ).rowCount,
      "Departman bulunamadı.",
      404,
    );
  const window = [user.site, department, from.toMillis(), end.toMillis(), now];
  const metrics = (
    await q.query(
      `with shifts as (
      select r.* from records r where r.site=$1 and r.kind='shift' and ($2::uuid is null or r.dept=$2)
        and r.state not in ('archived','cancel')
        and (r.data->>'start')::bigint < $4::bigint and (r.data->>'end')::bigint > $3::bigint
    ), assignments as (
      select a.* from records a join shifts p on p.site=a.site and p.id=a.parent where a.kind='assignment'
    ), sheets as (
      select h.* from records h join assignments a on a.site=h.site and a.id=h.parent where h.kind='sheet'
    ), applications as (
      select x.state from records x join shifts p on p.site=x.site and p.id=x.parent where x.kind='application'
    ), reviews as (
      select x.state from records x join assignments a on a.site=x.site and a.id=x.parent where x.kind in ('exception','dispute')
    )
    select
      (select count(*)::int from shifts) as shifts,
      (select count(*)::int from shifts where state='pending') as "pendingShifts",
      (select count(distinct parent)::int from shifts) as operations,
      (select coalesce(sum((data->>'capacity')::int),0)::int from shifts where state in ('published','full','closed')) as capacity,
      (select count(*)::int from assignments a join shifts p on p.site=a.site and p.id=a.parent where a.state='active' and p.state in ('published','full','closed')) as confirmed,
      (select count(distinct worker)::int from sheets where (data->>'rawIn')::bigint <= $5::bigint and data->>'rawOut' is null) as onsite,
      (select count(distinct worker)::int from sheets where (data->>'rawIn')::bigint >= $3::bigint and (data->>'rawIn')::bigint < $4::bigint) as attended,
      (select count(*)::int from assignments where state='absent') as absent,
      (select count(*)::int from applications where state='pending') as applicants,
      (select count(*)::int from sheets where state in ('waiting','review')) as "pendingSheets",
      (select count(*)::int from reviews where state='pending') as "pendingReviews",
      (select coalesce(sum((data->>'over')::int),0)::int from sheets where state='approved') as "approvedOvertime",
      case when $6::boolean then (select coalesce(sum(round((data->>'capacity')::numeric * (data->>'rate')::numeric * case when data->>'mode'='hour' then (((data->>'end')::numeric - (data->>'start')::numeric) / 60000 - (data->>'break')::numeric) / 60 else 1 end)),0)::bigint from shifts where state in ('published','full','closed')) end as "plannedCost"`,
      [...window, user.role === "hr"],
    )
  ).rows[0];
  const departments = (
    await q.query(
      `select d.id,d.label,
      coalesce(sum((p.data->>'capacity')::int) filter (where p.state in ('published','full','closed')),0)::int capacity,
      coalesce(sum(coalesce(a.confirmed,0)) filter (where p.state in ('published','full','closed')),0)::int confirmed,
      count(p.id) filter(where p.state='pending')::int pending
     from departments d
     left join records p on p.site=d.site and p.dept=d.id and p.kind='shift'
       and p.state in ('pending','published','full','closed') and (p.data->>'start')::bigint < $4::bigint and (p.data->>'end')::bigint > $3::bigint
     left join lateral (select count(*)::int confirmed from records r where r.site=p.site and r.parent=p.id and r.kind='assignment' and r.state='active') a on true
     where d.site=$1 and ($2::uuid is null or d.id=$2)
     group by d.id,d.label order by d.label`,
      window.slice(0, 4),
    )
  ).rows;
  if (user.role !== "hr") {
    delete metrics.plannedCost;
    delete metrics.applicants;
  } else metrics.plannedCost = Number(metrics.plannedCost);
  if (!(from.toMillis() <= now && end.toMillis() > now)) delete metrics.onsite;
  return {
    site: { name: site.name, company: site.company },
    from: from.toISODate(),
    to: to.toISODate(),
    today: localToday,
    department,
    metrics,
    departments,
  };
}
