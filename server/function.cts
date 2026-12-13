import type { IncomingMessage, ServerResponse } from "node:http";
type Handler = (req: IncomingMessage, res: ServerResponse) => void;
function previewMode() {
  return (
    process.env.VERCEL === "1" &&
    (process.env.VERCEL_ENV === "preview" ||
      process.env.VERCEL_ENV === "production") &&
    process.env.LIVE_STAFF_MODE === process.env.VERCEL_ENV
  );
}
function boot(): Handler | undefined {
  if (!previewMode()) return;
  try {
    // Resolve only in an explicitly enabled synthetic target.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { application } = require("./api.ts");
    return application();
  } catch {
    return;
  }
}
const handler = boot();
function unavailable(res: ServerResponse) {
  res.writeHead(503, {
    "Content-Type": "application/json",
    "Cache-Control": "private, no-store",
  });
  res.end(
    JSON.stringify({
      error: "Pilot kapalı. Vercel ortam ayarlarını kontrol edin.",
    }),
  );
}
// Vercel Build Output API Nodejs handler, with no listener or recurring timers.
export = function previewFunction(req: IncomingMessage, res: ServerResponse) {
  if (!handler || !previewMode()) return unavailable(res);
  const request = new URL(req.url ?? "/", "https://router.invalid");
  if (request.pathname === "/ev-api") {
    const route = request.searchParams.get("__ev_path") || "";
    if (!/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)?$/.test(route)) {
      res.writeHead(404);
      res.end();
      return;
    }
    request.searchParams.delete("__ev_path");
    req.url = "/api/" + route + request.search;
  }
  handler(req, res);
};
