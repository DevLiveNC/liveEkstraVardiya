import { z } from "zod";
import {
  check,
  digest,
  hash,
  settings,
  token,
  tx,
  type Scope,
} from "./core.ts";

export async function makeRecovery(s: Scope, raw: unknown) {
  check(!settings.preview, "Yalnız yerel pilot.", 403);
  s.allow("worker");
  const b = z
    .object({
      action: z.literal("makeRecovery"),
      password: z.string().min(1).max(128),
    })
    .strict()
    .parse(raw);
  s.auth(b);
  const scope = await s.q.query(
    "select 1 from members where account=$1 and role<>'worker' and enabled limit 1",
    [s.user.account],
  );
  check(!scope.rowCount, "Bu hesaba kullanıcı kurtarma kodu verilemez.", 403);
  const code = token();
  await s.q.query(
    `insert into worker_recovery_codes(account,code_hash,expires)
     values ($1,$2,now()+interval '24 hours')
     on conflict(account) do update set code_hash=excluded.code_hash,expires=excluded.expires`,
    [s.user.account, digest(code)],
  );
  return { code };
}
export async function useRecovery(raw: unknown) {
  check(!settings.preview, "Yalnız yerel pilot.", 403);
  const b = z
    .object({
      login: z.string().regex(/^[a-z0-9._-]{3,48}$/),
      code: z.string().regex(/^[a-f0-9]{64}$/),
      password: z
        .string()
        .min(12)
        .max(128)
        .refine((p) => p.trim() === p),
    })
    .strict()
    .parse(raw);
  return tx(async (q) => {
    const record = (
      await q.query(
        `delete from worker_recovery_codes c using accounts a
       where c.account=a.id and a.login=$1 and c.code_hash=$2 and c.expires>now()
       and exists(select 1 from members where account=a.id and enabled and role='worker')
       and not exists(select 1 from members where account=a.id and enabled and role<>'worker')
       returning c.account`,
        [b.login, digest(b.code)],
      )
    ).rows[0];
    check(record, "Kullanıcı adı veya kurtarma kodu doğrulanmadı.", 403);
    await q.query("update accounts set secret=$2 where id=$1", [
      record.account,
      hash(b.password),
    ]);
    await q.query(
      "delete from sessions where member in (select id from members where account=$1)",
      [record.account],
    );
    return { ok: true };
  });
}
