import type { PoolConfig } from "pg";
export interface PreviewConfig {
  origins: string[];
  secret: string;
}
const targets = {
  preview: "livestaff_preview",
  production: "livestaff_production",
} as const;
export const concordeStagingDatabase = "livestaff_concorde_staging";
const productionHost = "live-ekstra.vercel.app";
const generatedHost =
  /^live-ekstra-[a-z0-9]{6,20}-devlivencs-projects\.vercel\.app$/;
function refuse(): never {
  throw Error("Pilot ortamı veya veritabanı ayarı doğrulanamadı.");
}
function hostedDatabase(url: string | undefined, database: string): PoolConfig {
  if (!url) refuse();
  let d: URL;
  try {
    d = new URL(url);
  } catch {
    refuse();
  }
  if (
    !["postgres:", "postgresql:"].includes(d.protocol) ||
    !d.username ||
    !d.password ||
    !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(d.hostname) ||
    /(^|\.)(localhost|local|internal)$/i.test(d.hostname) ||
    d.pathname !== "/" + database ||
    d.hash ||
    !["verify-full", "require"].includes(d.searchParams.get("sslmode") || "") ||
    [...d.searchParams.keys()].some(
      (k) => !["sslmode", "channel_binding"].includes(k),
    )
  )
    refuse();
  // Do not allow a URL option to override certificate/host verification or pool settings.
  return {
    host: d.hostname,
    port: Number(d.port || 5432),
    user: decodeURIComponent(d.username),
    password: decodeURIComponent(d.password),
    database,
    ssl: { rejectUnauthorized: true },
    enableChannelBinding: true,
    connectionTimeoutMillis: 6000,
    // Do not send unsupported PostgreSQL startup parameters via a transaction pooler.
    query_timeout: 15000,
    idleTimeoutMillis: 5000,
    max: 3,
    allowExitOnIdle: true,
  };
}
export function config(
  env: NodeJS.ProcessEnv,
  setup = false,
): { db: PoolConfig; preview?: PreviewConfig; concordeStaging?: true } {
  const wantsConcorde = env.CONCORDE_PRIVATE_STAGING !== undefined;
  if (
    wantsConcorde &&
    (env.CONCORDE_PRIVATE_STAGING !== "1" ||
      setup ||
      env.VERCEL ||
      env.VERCEL_ENV ||
      env.NODE_ENV === "production" ||
      (env.LIVE_STAFF_MODE && env.LIVE_STAFF_MODE !== "local") ||
      env.DIRECT_URL ||
      env.PREVIEW_ACCESS_KEY ||
      env.DEMO_PASSWORD)
  )
    refuse();
  if (setup) {
    const target =
      env.PREVIEW_SETUP_CONFIRM === "SYNTHETIC_LIVESTAFF_PRODUCTION"
        ? "production"
        : env.PREVIEW_SETUP_CONFIRM === "SYNTHETIC_LIVESTAFF_PREVIEW"
          ? "preview"
          : undefined;
    if (
      env.VERCEL ||
      env.VERCEL_ENV ||
      env.NODE_ENV === "production" ||
      !target ||
      env.PREVIEW_ACCESS_KEY ||
      env.DATABASE_URL ||
      !env.DEMO_PASSWORD ||
      env.DEMO_PASSWORD.length < 20 ||
      env.DEMO_PASSWORD.length > 128 ||
      env.DEMO_PASSWORD.trim() !== env.DEMO_PASSWORD ||
      env.DEMO_PASSWORD === env.APP_KEY ||
      !env.APP_KEY ||
      !/^[a-f0-9]{64}$/i.test(env.APP_KEY)
    )
      refuse();
    const db = hostedDatabase(env.DIRECT_URL, targets[target]);
    if (db.host?.split(".")[0].endsWith("-pooler")) refuse();
    return { db };
  }
  if (
    env.VERCEL ||
    env.VERCEL_ENV ||
    env.NODE_ENV === "production" ||
    (env.LIVE_STAFF_MODE && env.LIVE_STAFF_MODE !== "local")
  ) {
    if (
      env.VERCEL !== "1" ||
      (env.VERCEL_ENV !== "preview" && env.VERCEL_ENV !== "production") ||
      env.LIVE_STAFF_MODE !== env.VERCEL_ENV ||
      (env.VERCEL_TARGET_ENV && env.VERCEL_TARGET_ENV !== env.VERCEL_ENV) ||
      !env.VERCEL_URL ||
      !generatedHost.test(env.VERCEL_URL) ||
      !env.PREVIEW_ACCESS_KEY ||
      !/^[a-f0-9]{64}$/i.test(env.PREVIEW_ACCESS_KEY) ||
      !env.APP_KEY ||
      !/^[a-f0-9]{64}$/i.test(env.APP_KEY) ||
      env.PREVIEW_ACCESS_KEY.toLowerCase() === env.APP_KEY.toLowerCase() ||
      env.DIRECT_URL ||
      env.DEMO_PASSWORD ||
      env.PREVIEW_SETUP_CONFIRM
    )
      refuse();
    return {
      db: hostedDatabase(env.DATABASE_URL, targets[env.VERCEL_ENV]),
      preview: {
        origins: [
          "https://" + env.VERCEL_URL,
          ...(env.VERCEL_ENV === "production"
            ? ["https://" + productionHost]
            : []),
        ],
        secret: env.PREVIEW_ACCESS_KEY,
      },
    };
  }
  if (env.LIVE_STAFF_MODE && env.LIVE_STAFF_MODE !== "local") refuse();
  const url = env.DATABASE_URL;
  if (!url) refuse();
  const local = new URL(url);
  if (
    !["postgres:", "postgresql:"].includes(local.protocol) ||
    !["127.0.0.1", "localhost"].includes(local.hostname) ||
    local.search ||
    local.hash ||
    Object.values(targets).some((db) => local.pathname === "/" + db) ||
    (local.pathname === "/" + concordeStagingDatabase) !== wantsConcorde
  )
    refuse();
  return {
    db: { connectionString: url, max: 8 },
    ...(wantsConcorde ? { concordeStaging: true } : {}),
  };
}
