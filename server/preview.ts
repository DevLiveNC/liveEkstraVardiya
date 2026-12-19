import {
  createHash,
  createHmac,
  timingSafeEqual,
  randomBytes,
} from "node:crypto";
import type { Express, Request } from "express";
import { rateLimit } from "express-rate-limit";
import type { PreviewConfig } from "./config.ts";
import { db, sign, check, settings } from "./core.ts";
export const previewID = () =>
  sign("liveStaff:synthetic:" + settings.db.database + ":v1");
const equal = (a: string, b: string) =>
  timingSafeEqual(
    createHash("sha256").update(a).digest(),
    createHash("sha256").update(b).digest(),
  );
const name = "__Host-ev-access";
const options = {
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
  path: "/",
};
export function lockPreview(app: Express, config: PreviewConfig) {
  const signature = (req: Request, body: string) =>
    createHmac("sha256", config.secret)
      .update("https://" + req.get("host") + "|" + body)
      .digest("hex");
  function allowed(req: Request) {
    const v =
      (req.headers.cookie ?? "").match(
        /(?:^|; *)__Host-ev-access=([a-f0-9.]+)/,
      )?.[1] ?? "";
    const [exp, nonce, sig] = v.split(".");
    return (
      !!sig &&
      Number(exp) > Date.now() &&
      equal(signature(req, exp + "." + nonce), sig)
    );
  }
  app.use("/api", (req, res, next) => {
    if (
      !config.origins.includes("https://" + req.get("host")) ||
      req.get("x-forwarded-proto") !== "https" ||
      (req.method !== "GET" &&
        req.get("origin") !== "https://" + req.get("host"))
    )
      return res
        .status(403)
        .json({ error: "Önizlemenin özgün HTTPS bağlantısını açın." });
    next();
  });
  app.get("/api/access", (req, res) => {
    res.json({ preview: true, unlocked: allowed(req) });
  });
  app.post(
    "/api/unlock",
    rateLimit({
      windowMs: 60000,
      limit: 8,
      skipSuccessfulRequests: true,
      message: { error: "Bir dakika sonra tekrar deneyin." },
    }),
    (req, res) => {
      const key = req.body?.key;
      check(
        typeof key === "string" &&
          key.length === 64 &&
          equal(key, config.secret),
        "Önizleme anahtarı doğrulanmadı.",
        403,
      );
      const ttl = 8 * 3600000,
        body = String(Date.now() + ttl) + "." + randomBytes(16).toString("hex");
      res
        .cookie(name, body + "." + signature(req, body), {
          ...options,
          maxAge: ttl,
        })
        .json({ ok: true });
    },
  );
  app.use("/api", async (req, res, next) => {
    if (!allowed(req))
      return res
        .status(403)
        .json({ error: "Önizleme erişimi gerekli.", locked: true });
    const disabled = [
      "link",
      "anonymize",
      "privacy",
      "document",
      "profile",
      "saveOnboarding",
      "makeRecovery",
      "account",
      "join",
      "member",
      "openSite",
      "role",
      "toggle",
      "reviewDoc",
    ];
    if (
      req.body?.register ||
      disabled.includes(
        typeof req.body?.action === "string" ? req.body.action.trim() : "",
      ) ||
      req.path.toLowerCase().startsWith("/file/") ||
      req.path.toLowerCase() === "/onboarding"
    )
      return res.status(403).json({
        error:
          "Önizlemede yalnız örnek kişiler ve test hesapları kullanılabilir.",
      });
    const valid = await db.query(
      "SELECT 1 FROM ev_preview_identity WHERE marker=$1 AND current_database()=$2",
      [previewID(), settings.db.database],
    );
    check(valid.rowCount, "Önizleme veritabanı eşleşmedi.", 503);
    next();
  });
  app.post("/api/logout", (_req, res, next) => {
    res.clearCookie(name, options);
    next();
  });
}
