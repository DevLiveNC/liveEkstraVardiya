import { config } from "./config.ts";
// Runs only from an operator's workstation; never during install, build or cold start.
async function prepare() {
  config(process.env, true);
  const { db, settings } = await import("./core.ts");
  const { migrate, seed } = await import("./setup.ts");
  const { previewID } = await import("./preview.ts");
  const q = await db.connect();
  try {
    await q.query("select pg_advisory_lock(84073331)");
    const prior = (
      await q.query(
        "select to_regclass('public.ev_preview_identity') as marker, current_database() as name",
      )
    ).rows[0];
    if (prior.name !== settings.db.database) throw Error();
    if (!prior.marker) {
      const existing = await q.query(
        "select 1 from pg_tables where schemaname not in ('pg_catalog','information_schema') and schemaname not like 'pg_%' limit 1",
      );
      if (existing.rowCount) throw Error();
      await q.query("BEGIN");
      await q.query(
        "CREATE TABLE public.ev_preview_identity (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),marker text NOT NULL)",
      );
      await q.query(
        "INSERT INTO public.ev_preview_identity (marker) VALUES($1)",
        [previewID()],
      );
      await q.query("COMMIT");
    } else if (
      !(
        await q.query(
          "select 1 from public.ev_preview_identity where marker=$1",
          [previewID()],
        )
      ).rowCount
    )
      throw Error();
    await migrate();
    await seed();
    console.log("Sentetik pilot şeması hazır. Mevcut örnekler sıfırlanmadı.");
  } finally {
    q.release(true);
    await db.end();
  }
}
prepare().catch(() => {
  console.error(
    "Pilot kurulumu durdu. Onay, boş test DB, TLS, anahtar ve yetkileri kontrol edin.",
  );
  process.exitCode = 1;
});
