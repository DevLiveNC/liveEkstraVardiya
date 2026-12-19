import { z } from "zod";
import { check, type Body, type Scope } from "./core.ts";
const roles = ["worker", "lead", "hr"];
const isWorker = (s: Scope) => s.user.role === "worker";

async function openThread(s: Scope, id: string) {
  s.allow(...roles);
  const c = (
    await s.q.query(
      `select c.* from staff_conversations c
     join members w on w.site=c.site and w.id=c.worker and w.enabled and w.role='worker'
     join members t on t.site=c.site and t.id=c.staff and t.enabled and t.role in ('hr','lead')
     left join records r on r.site=c.site and r.id=c.context
     where c.site=$1 and c.id=$2 and
       (c.worker=$3 or (c.staff=$3 and (t.role='hr' or (r.kind='assignment' and r.dept=t.dept))))`,
      [s.site.id, z.uuid().parse(id), s.user.id],
    )
  ).rows[0];
  check(c, "Konuşma bulunamadı.", 404);
  return c;
}

export async function conversations(s: Scope, input: unknown) {
  s.allow(...roles);
  const { q } = z
    .object({ q: z.string().trim().max(80).default("") })
    .parse(input);
  const rows = (
    await s.q.query(
      `select c.id,c.topic,c.context,
      case when c.worker=$2 then t.name else w.name end as name,
      coalesce(last.created,c.created) as updated,
      (select count(*)::int from staff_messages m where m.site=c.site and m.conversation=c.id
         and m.author<>$2 and m.id>case when c.worker=$2 then c.worker_seen else c.staff_seen end) as unread
    from staff_conversations c
    join members w on w.site=c.site and w.id=c.worker and w.enabled and w.role='worker'
    join members t on t.site=c.site and t.id=c.staff and t.enabled and t.role in ('hr','lead')
    left join records r on r.site=c.site and r.id=c.context
    left join lateral (select created from staff_messages m where m.site=c.site and m.conversation=c.id order by id desc limit 1) last on true
    where c.site=$1 and (c.worker=$2 or (c.staff=$2 and (t.role='hr' or (r.kind='assignment' and r.dept=t.dept))))
      and ($3='' or strpos(lower(c.topic),lower($3))>0 or strpos(lower(case when c.worker=$2 then t.name else w.name end),lower($3))>0
        or exists (select 1 from staff_messages m where m.site=c.site and m.conversation=c.id and strpos(lower(m.body),lower($3))>0))
    order by updated desc,c.id limit 100`,
      [s.site.id, s.user.id, q],
    )
  ).rows;
  const preference = (
    await s.q.query(
      "select announcements from staff_notification_preferences where site=$1 and member=$2",
      [s.site.id, s.user.id],
    )
  ).rows[0];
  return { rows, announcements: preference?.announcements ?? true };
}

export async function thread(s: Scope, id: string, input: unknown) {
  const c = await openThread(s, id);
  const { before } = z
    .object({
      before: z
        .string()
        .regex(/^\d{1,18}$/)
        .optional(),
    })
    .parse(input);
  const rows = (
    await s.q.query(
      `select id,body,created,author=$3 as mine,id <= $4::bigint as seen from staff_messages
      where site=$1 and conversation=$2 and ($5::bigint is null or id<$5::bigint) order by id desc limit 50`,
      [
        s.site.id,
        c.id,
        s.user.id,
        isWorker(s) ? c.staff_seen : c.worker_seen,
        before ?? null,
      ],
    )
  ).rows.reverse();
  return {
    id: c.id,
    topic: c.topic,
    rows,
    earlier: rows.length === 50 ? rows[0].id : null,
  };
}

const bodyText = z.string().trim().min(1).max(1200);
export async function communicate(s: Scope, b: Body) {
  switch (b.action) {
    case "chatOpen": {
      s.allow(...roles);
      const context = b.id ? z.uuid().parse(b.id) : null;
      const r = context
        ? s.rows.find(
            (row) =>
              row.id === context &&
              ["application", "assignment"].includes(row.kind),
          )
        : null;
      check(!context || r?.worker, "İş bağlamı bulunamadı.", 404);
      if (s.user.role === "lead")
        check(
          r?.kind === "assignment" && r.dept === s.user.dept,
          "Bu vardiyaya erişemezsiniz.",
          404,
        );
      if (isWorker(s) && r)
        check(r.worker === s.user.id, "İş bağlamı bulunamadı.", 404);
      if (!r) check(isWorker(s), "Destek konuşmasını çalışan açar.", 403);
      const existing =
        isWorker(s) &&
        (
          await s.q.query(
            "select c.id from staff_conversations c join members t on t.site=c.site and t.id=c.staff and t.enabled and t.role='hr' where c.site=$1 and c.worker=$2 and c.context is not distinct from $3::uuid order by c.created limit 1",
            [s.site.id, s.user.id, context],
          )
        ).rows[0];
      if (existing) {
        await openThread(s, existing.id);
        return { id: existing.id };
      }
      const staff = isWorker(s)
        ? (
            await s.q.query(
              "select id from members where site=$1 and enabled and role='hr' order by id limit 1",
              [s.site.id],
            )
          ).rows[0]?.id
        : s.user.id;
      check(staff, "Bu tesiste erişilebilir İK yetkilisi yok.");
      const topic = r
        ? r.kind === "application"
          ? s.get("shift", r.parent!).data.title
          : r.data.title
        : "Tesis desteği";
      return (
        await s.q.query(
          `insert into staff_conversations(site,worker,staff,context,topic) values ($1,$2,$3,$4,$5)
         on conflict(site,worker,staff,context) do update set topic=staff_conversations.topic returning id`,
          [s.site.id, r?.worker ?? s.user.id, staff, context, topic],
        )
      ).rows[0];
    }
    case "chatSend": {
      const t = await openThread(s, b.id);
      const body = bodyText.parse(b.body),
        nonce = z.uuid().parse(b.nonce);
      const result = (
        await s.q.query(
          `insert into staff_messages(site,conversation,author,nonce,body)
         values($1,$2,$3,$4,$5) on conflict(conversation,author,nonce) do nothing returning id`,
          [s.site.id, t.id, s.user.id, nonce, body],
        )
      ).rows[0];
      if (result) return result;
      const old = (
        await s.q.query(
          "select id,body from staff_messages where site=$1 and conversation=$2 and author=$3 and nonce=$4",
          [s.site.id, t.id, s.user.id, nonce],
        )
      ).rows[0];
      check(old?.body === body, "Yeniden denemede mesaj içeriği değişti.", 409);
      return { id: old.id };
    }
    case "chatRead": {
      const t = await openThread(s, b.id);
      const id = z
          .string()
          .regex(/^\d{1,18}$/)
          .parse(b.through),
        column = isWorker(s) ? "worker_seen" : "staff_seen";
      const result = await s.q.query(
        `update staff_conversations c set ${column}=greatest(${column},$3::bigint)
        where c.site=$1 and c.id=$2 and exists(select 1 from staff_messages m where m.site=c.site and m.conversation=c.id and m.id=$3::bigint)`,
        [s.site.id, t.id, id],
      );
      check(result.rowCount, "Okunan mesaj bulunamadı.", 404);
      return { id: t.id };
    }
    case "noticeRead": {
      s.allow("worker");
      const n = s.get("notice", z.uuid().parse(b.id));
      return s.update(n, "read");
    }
    case "notifyPrefs": {
      s.allow("worker");
      const value = z.boolean().parse(b.announcements);
      await s.q.query(
        `insert into staff_notification_preferences(site,member,announcements) values($1,$2,$3)
        on conflict(site,member) do update set announcements=excluded.announcements`,
        [s.site.id, s.user.id, value],
      );
      return { id: s.user.id };
    }
    case "announcement": {
      s.allow("hr");
      const content = bodyText.max(400).parse(b.body),
        nonce = z.uuid().parse(b.nonce);
      const inserted = await s.q.query(
        "insert into staff_announcements(site,nonce,staff) values($1,$2,$3) on conflict do nothing",
        [s.site.id, nonce, s.user.id],
      );
      if (!inserted.rowCount) return { id: nonce };
      const eligible = (
        await s.q.query(
          `select m.id from members m left join staff_notification_preferences p on p.site=m.site and p.member=m.id
          where m.site=$1 and m.role='worker' and m.enabled and coalesce(p.announcements,true)`,
          [s.site.id],
        )
      ).rows;
      const recipients = new Set(eligible.map((r) => r.id));
      for (const r of s.list("profile"))
        if (recipients.has(r.worker))
          s.notify(r, "Duyuru: " + content, "announcement/" + nonce);
      s.audit("announcement");
      return { id: nonce };
    }
  }
}

export const communicationActions = new Set([
  "chatOpen",
  "chatSend",
  "chatRead",
  "noticeRead",
  "notifyPrefs",
  "announcement",
]);

// No notification text or target leaves this process. This adapter captures only a synthetic event ID.
export async function captureLocalOutbox(
  q: Scope["q"],
  site: string,
  now: number,
  accept: (id: string) => Promise<unknown> = (id) =>
    q.query(
      "insert into staff_delivery_receipts(message,captured) values($1,$2) on conflict do nothing",
      [id, new Date(now)],
    ),
) {
  const events = (
    await q.query(
      `select o.message,o.failures from outbox o join records r on r.id=o.message
     where r.site=$1 and o.captured is null and o.failures<6 and (o.attempt_after is null or o.attempt_after<=$2)
     order by o.message limit 80 for update of o skip locked`,
      [site, new Date(now)],
    )
  ).rows;
  for (const event of events) {
    await q.query("savepoint local_delivery");
    try {
      await accept(event.message);
      await q.query(
        "update outbox set captured=$2,attempt_after=null where message=$1",
        [event.message, new Date(now)],
      );
    } catch {
      await q.query("rollback to savepoint local_delivery");
      await q.query(
        "update outbox set failures=failures+1,attempt_after=$2 where message=$1",
        [
          event.message,
          new Date(now + Math.min(3600, 15 * 2 ** event.failures) * 1000),
        ],
      );
    }
    await q.query("release savepoint local_delivery");
  }
  return events.length;
}
