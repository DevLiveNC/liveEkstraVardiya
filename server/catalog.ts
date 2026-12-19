import { DateTime } from "luxon";
import type { PoolClient } from "pg";
import { z } from "zod";
import { db, check, type Body, type Member } from "./core.ts";

const uuid = z.uuid();
const portalQuery = z
  .object({
    listing: uuid.optional(),
    q: z.string().trim().max(80).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(100),
    after: z
      .string()
      .regex(/^\d{1,15}:[0-9a-f-]{36}$/i)
      .optional(),
  })
  .strict();
const visible = [
  "title",
  "venue",
  "start",
  "end",
  "deadline",
  "rate",
  "mode",
  "break",
  "dress",
  "shuttle",
  "meeting",
  "document",
  "terms",
  "capacity",
  "meal",
  "experience",
] as const;

export async function pilotCatalog(slug: string, raw: unknown, now: number) {
  const request = portalQuery.parse(raw);
  const site = (
    await db.query(
      "select id,name,slug,zone,policy->>'brand' as brand from sites where slug=$1",
      [
        z
          .string()
          .regex(/^[a-z0-9-]{1,60}$/)
          .parse(slug),
      ],
    )
  ).rows[0];
  check(site, "Tesis bulunamadı.", 404);
  const after = request.after?.split(":");
  const afterId = after ? uuid.parse(after[1]) : null;
  const { rows } = await db.query(
    `select id,kind,state,data from records
       where site=$1 and kind='shift' and state='published'
         and (data->>'deadline')::bigint>$2
         and ($3::uuid is null or id=$3)
         and ($4::text is null or strpos(lower(coalesce(data->>'title','') || ' ' || coalesce(data->>'venue','')),lower($4))>0)
         and ($5::bigint is null or ((data->>'start')::bigint,id)>($5::bigint,$6::uuid))
       order by (data->>'start')::bigint,id
       limit $7`,
    [
      site.id,
      now,
      request.listing ?? null,
      request.q || null,
      after?.[0] ?? null,
      afterId,
      request.limit + 1,
    ],
  );
  const shifts = rows.slice(0, request.limit).map((r) => {
    const data: Body = {};
    for (const k of visible) if (Object.hasOwn(r.data, k)) data[k] = r.data[k];
    return { id: r.id, kind: r.kind, state: r.state, data };
  });
  const last = shifts.at(-1);
  return {
    site,
    shifts,
    next:
      rows.length > request.limit && last
        ? last.data.start + ":" + last.id
        : null,
  };
}

const workerQuery = portalQuery.extend({
  after: z
    .string()
    .regex(/^-?\d{1,15}:[0-9a-f-]{36}$/i)
    .optional(),
  sort: z.enum(["soonest", "newest", "rate"]).default("soonest"),
  mode: z.enum(["hour", "shift"]).optional(),
  meal: z.enum(["1"]).optional(),
  experience: z.enum(["entry", "experienced"]).optional(),
  dept: uuid.optional(),
  day: z.iso.date().optional(),
  min: z.coerce.number().int().min(0).max(100_000_000).optional(),
  span: z.enum(["short", "long"]).optional(),
  favorite: z.enum(["1"]).optional(),
  time: z.enum(["day", "night"]).optional(),
  shuttle: z.enum(["1"]).optional(),
});
export async function workerCatalog(
  q: PoolClient,
  user: Member,
  raw: unknown,
  now: number,
) {
  check(user.role === "worker", "Bu işlem için yetkiniz yok.", 403);
  const x = workerQuery.parse(raw);
  const site = (
    await q.query("select zone from sites where id=$1", [user.site])
  ).rows[0];
  const day = x.day ? DateTime.fromISO(x.day, { zone: site.zone }) : undefined;
  const after = x.after?.split(":");
  const afterId = after ? uuid.parse(after[1]) : null;
  const sortKey = {
    soonest: "(r.data->>'start')::bigint",
    newest: "-(extract(epoch from r.created)*1000)::bigint",
    rate: "-(r.data->>'rate')::bigint",
  }[x.sort];
  const { rows } = await q.query(
    `select r.id,r.dept,r.state,r.data, f.shift is not null as favorite, ${sortKey} as rank,
        (select count(*)::int from records a where a.site=r.site and a.kind='assignment' and a.parent=r.id and a.state='active') as filled,
        (select a.state from records a where a.site=r.site and a.kind='application' and a.parent=r.id and a.worker=$2) as application
      from records r left join worker_favorites f on f.site=r.site and f.shift=r.id and f.worker=$2
      where r.site=$1 and r.kind='shift' and (r.state='published' or ($4::uuid is not null and r.state='full'))
        and (r.data->>'deadline')::bigint>$3 and (r.data->>'end')::bigint>$3
        and ($4::uuid is null or r.id=$4)
        and ($5::text is null or strpos(lower(coalesce(r.data->>'title','')||' '||coalesce(r.data->>'venue','')),lower($5))>0)
        and ($6::uuid is null or r.dept=$6)
        and ($7::bigint is null or ((r.data->>'start')::bigint >= $7 and (r.data->>'start')::bigint < $8))
        and ($9::bigint is null or (r.data->>'rate')::bigint >= $9)
        and (not $10::boolean or f.shift is not null)
        and ($11::text is null or ((r.data->>'end')::bigint-(r.data->>'start')::bigint < 21600000)=($11='short'))
        and ($12::bigint is null or (${sortKey},r.id)>($12::bigint,$13::uuid))
        and ($15::text is null or (extract(hour from to_timestamp((r.data->>'start')::double precision / 1000) at time zone $16::text) between 6 and 20)=($15='day'))
        and (not $17::boolean or lower(coalesce(r.data->>'shuttle','')) not in ('','yok','hayır'))
        and (not $18::boolean or r.data->>'meal'='true')
        and ($19::text is null or r.data->>'experience'=$19)
        and ($20::text is null or r.data->>'mode'=$20)
      order by rank,r.id limit $14`,
    [
      user.site,
      user.id,
      now,
      x.listing ?? null,
      x.q || null,
      x.dept ?? null,
      day?.toMillis() ?? null,
      day?.plus({ days: 1 }).toMillis() ?? null,
      x.min ?? null,
      !!x.favorite,
      x.span ?? null,
      after?.[0] ?? null,
      afterId,
      x.limit + 1,
      x.time ?? null,
      site.zone,
      !!x.shuttle,
      !!x.meal,
      x.experience ?? null,
      x.mode ?? null,
    ],
  );
  const shifts = rows.slice(0, x.limit).map((r) => ({
    id: r.id,
    dept: r.dept,
    state: r.state,
    favorite: r.favorite,
    application: r.application,
    filled: r.filled,
    data: Object.fromEntries(
      visible
        .filter((k) => Object.hasOwn(r.data, k))
        .map((k) => [k, r.data[k]]),
    ),
  }));
  const last = shifts.at(-1);
  return {
    shifts,
    next:
      rows.length > x.limit && last
        ? rows[x.limit - 1].rank + ":" + last.id
        : null,
  };
}

export async function saveFavorite(
  q: PoolClient,
  user: Member,
  raw: unknown,
  now: number,
) {
  check(user.role === "worker", "Bu işlem için yetkiniz yok.", 403);
  const x = z
    .object({
      action: z.literal("favoriteShift"),
      shift: uuid,
      save: z.boolean(),
    })
    .strict()
    .parse(raw);
  if (!x.save) {
    await q.query(
      "delete from worker_favorites where site=$1 and worker=$2 and shift=$3",
      [user.site, user.id, x.shift],
    );
    return { favorite: false };
  }
  const found = await q.query(
    "select 1 from records where site=$1 and id=$2 and kind='shift' and state in ('published','full') and (data->>'deadline')::bigint>$3 for share",
    [user.site, x.shift, now],
  );
  check(found.rowCount, "Bu ilan bulunamadı.", 404);
  await q.query(
    "insert into worker_favorites(site,worker,shift) values($1,$2,$3) on conflict do nothing",
    [user.site, user.id, x.shift],
  );
  return { favorite: true };
}
