import console from "node:console";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const db = randomBytes(20).toString("hex");
writeFileSync(
  ".env",
  [
    "DB_PASSWORD=" + db,
    "DATABASE_URL=postgresql://pilot:" + db + "@127.0.0.1:55372/pilot",
    "APP_KEY=" + randomBytes(32).toString("hex"),
    "DEMO_PASSWORD=" + randomBytes(12).toString("hex"),
    "PORT=4097",
  ].join("\n") + "\n",
  { mode: 0o600, flag: "wx" },
);
console.log(
  "Yerel .env oluşturuldu. Giriş ve yeniden doğrulama: DEMO_PASSWORD.",
);
