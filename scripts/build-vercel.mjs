import { Buffer } from "node:buffer";
import { build } from "esbuild";
import {
  mkdir,
  cp,
  writeFile,
  readdir,
  readFile,
  rename,
  stat,
} from "node:fs/promises";
import process from "node:process";
import console from "node:console";

if (
  process.env.VERCEL_ENV &&
  !["preview", "production"].includes(process.env.VERCEL_ENV)
)
  throw Error("Desteklenmeyen Vercel hedefi.");
const output = ".vercel/output";
const dir = output + "/functions/ev-api.func";
const demo = output + "/functions/concorde-demo-api.func";
// Refuse to mix a previous or manually edited output with this artifact.
const previous = await stat(output).catch(() => null);
if (previous) {
  const entries = await readdir(output);
  if (entries.length)
    await rename(output, ".vercel/previous-output-" + Date.now());
}
await mkdir(dir, { recursive: true });
await mkdir(demo, { recursive: true });
const json = async (path, data) =>
  writeFile(path, JSON.stringify(data, null, 2));
await build({
  entryPoints: ["src/concorde-field-camera.ts"],
  platform: "browser",
  target: "es2020",
  outfile: "dist/concorde-demo/field-camera.js",
  format: "esm",
  bundle: true,
  minify: true,
  legalComments: "eof",
});
await cp("dist", output + "/static", { recursive: true });
await build({
  entryPoints: ["server/function.cts"],
  platform: "node",
  target: "node24",
  outfile: dir + "/index.cjs",
  format: "cjs",
  bundle: true,
  // Native PG is optional; the preview rejects image uploads before document decoding.
  external: ["pg-native", "sharp"],
  legalComments: "eof",
});
await json(dir + "/.vc-config.json", {
  runtime: "nodejs24.x",
  launcherType: "Nodejs",
  handler: "index.cjs",
  shouldAddHelpers: false,
  maxDuration: 30,
});
await build({
  entryPoints: ["server/concorde-demo-function.cts"],
  platform: "node",
  target: "node24",
  outfile: demo + "/index.cjs",
  format: "cjs",
  bundle: true,
  external: ["pg-native"],
  legalComments: "eof",
});
await json(demo + "/.vc-config.json", {
  runtime: "nodejs24.x",
  launcherType: "Nodejs",
  handler: "index.cjs",
  shouldAddHelpers: false,
  maxDuration: 25,
});
await json(output + "/config.json", {
  version: 3,
  routes: [
    {
      src: "^/(.*)$",
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy":
          "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
      },
      continue: true,
    },
    {
      src: "^/api/([A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)?)$",
      dest: "/ev-api?__ev_path=$1",
      headers: { "Cache-Control": "private, no-store" },
    },
    {
      src: "^/(?:pilot|ilan|ilanlar|calisanlar|isletmeler|nasil-calisir|hakkimizda|sss|iletisim|demo|giris|kayit|parola|app|otel|finans|kapi|platform)(?:/[^/]+)*/?$",
      dest: "/index.html",
      headers: { "Cache-Control": "no-store" },
    },
    {
      src: "^/concorde-demo-api/(state|action)/?$",
      dest: "/concorde-demo-api?__concorde_op=$1",
      headers: { "Cache-Control": "private, no-store" },
    },
    {
      src: "^/(?:concorde-demo(?:/(?:aday|yonetim))?/?)?$",
      dest: "/concorde-demo/index.html",
      headers: { "Cache-Control": "no-cache" },
    },
    { handle: "filesystem" },
  ],
});
const names = await readdir(output, { recursive: true, withFileTypes: true });
for (const entry of names) {
  if (!entry.isFile()) continue;
  if (/(^\.env|\.sql$|\.dump$|\.pem$|\.map$)/i.test(entry.name))
    throw Error("Beklenmeyen çıktı dosyası.");
  const bytes = await readFile(entry.parentPath + "/" + entry.name);
  for (const name of [
    "APP_KEY",
    "CONCORDE_DEMO_SECRET",
    "CONCORDE_FIELD_DATABASE_URL",
    "CONCORDE_FIELD_SECRET",
    "CONCORDE_FIELD_STAFF_KEY",
    "PREVIEW_ACCESS_KEY",
    "DATABASE_URL",
    "DIRECT_URL",
    "DEMO_PASSWORD",
  ]) {
    const val = process.env[name];
    if (val && val.length > 10 && bytes.includes(Buffer.from(val)))
      throw Error("Derlemede özel değer bulundu.");
  }
}
console.log(
  "Vercel Build Output API v3: statik Vite + ev-api Node.js (veritabanı bağlantısı yapılmadı).",
);
