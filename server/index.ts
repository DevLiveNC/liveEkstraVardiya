import { settings } from "./core.ts";
import { application, jobs } from "./api.ts";
import { verifyConcordeBootstrap } from "./concorde-staging.ts";
if (settings.preview) throw Error("Önizlemede yerel sunucu açılmaz.");
if (settings.concordeStaging) await verifyConcordeBootstrap();
const port = Number(process.env.PORT ?? 4097);
application().listen(port, "127.0.0.1", () =>
  console.log("Yerel pilot: http://127.0.0.1:" + port),
);
let running = false;
async function cycle() {
  if (running) return;
  running = true;
  try {
    await jobs();
  } catch {
    console.error(
      JSON.stringify({ type: "queue", status: "retry", at: new Date() }),
    );
  } finally {
    running = false;
  }
}
void cycle();
setInterval(cycle, 15000).unref();
