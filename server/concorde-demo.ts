import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import QRCode from "qrcode";

const NAME = "concorde_room_v2";
const TTL = 2 * 60 * 60 * 1000;
const AAD = Buffer.from("liveStaff:public-synthetic-room:v2");
const ROLE_USERS = {
  hr: { login: "demo.hr", pass: "ORNEK-IK", display: "Test Yetkilisi" },
  gate: {
    login: "demo.kapi",
    pass: "ORNEK-KAPI",
    display: "Test Kapı Görevlisi",
  },
} as const;
type Actor = keyof typeof ROLE_USERS | "candidate" | null;
const PROFILE = {
  department: ["banket", "mutfak", "kat", "etkinlik"],
  experience: ["baslangic", "bir-sezon", "iki-sezon"],
  availability: ["gunduz", "aksam", "esnek"],
} as const;
type Profile = { [K in keyof typeof PROFILE]: (typeof PROFILE)[K][number] };

type Job = {
  id: number;
  role: number;
  slot: number;
  seats: number;
  phase: number;
  closed?: boolean;
};
type Room = {
  version: 2;
  id: string;
  expires: number;
  sequence: number;
  actor: Actor;
  candidate: { login: string; proof: string; profile: Profile | null } | null;
  jobs: Job[];
};
const seed = (): Job[] => [
  { id: 1, role: 0, slot: 0, seats: 4, phase: 0 },
  { id: 2, role: 1, slot: 1, seats: 2, phase: 0 },
];
const fresh = (now: number): Room => ({
  version: 2,
  id: randomBytes(12).toString("base64url"),
  expires: now + TTL,
  sequence: 0,
  actor: null,
  candidate: null,
  jobs: seed(),
});
class DemoError extends Error {
  constructor(
    public status: number,
    detail: string,
  ) {
    super(detail);
  }
}
function requireValue(
  value: unknown,
  status: number,
  detail: string,
): asserts value {
  if (!value) throw new DemoError(status, detail);
}
function getKey() {
  const credential = process.env.CONCORDE_DEMO_SECRET;
  requireValue(
    credential && /^[a-f0-9]{64}$/i.test(credential),
    503,
    "Demo hizmeti şu anda kullanılamıyor.",
  );
  return createHmac("sha256", Buffer.from(credential, "hex"))
    .update(AAD)
    .digest();
}
const mac = (key: Buffer, label: string) =>
  createHmac("sha256", key).update(label).digest("base64url");
function eq(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function pack(room: Room, key: Buffer) {
  const iv = randomBytes(12),
    box = createCipheriv("aes-256-gcm", key, iv);
  box.setAAD(AAD);
  return Buffer.concat([
    iv,
    box.update(JSON.stringify(room)),
    box.final(),
    box.getAuthTag(),
  ]).toString("base64url");
}
function unpack(req: IncomingMessage, key: Buffer, now: number): Room | null {
  const value = req.headers.cookie?.match(
    /(?:^|;\s*)concorde_room_v2=([a-z0-9_-]+)(?:;|$)/i,
  )?.[1];
  if (!value || value.length > 3300) return null;
  try {
    const bytes = Buffer.from(value, "base64url"),
      box = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
    box.setAAD(AAD);
    box.setAuthTag(bytes.subarray(-16));
    const room: Room = JSON.parse(
      Buffer.concat([
        box.update(bytes.subarray(12, -16)),
        box.final(),
      ]).toString(),
    );
    return room.version === 2 && room.expires > now ? room : null;
  } catch {
    return null;
  }
}
const safeBody = async (
  req: IncomingMessage,
): Promise<Record<string, unknown>> => {
  requireValue(
    /^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? ""),
    415,
    "Demo isteği JSON olmalı.",
  );
  const parts: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += Buffer.byteLength(chunk);
    requireValue(size <= 2048, 413, "Demo isteği çok büyük.");
    parts.push(Buffer.from(chunk));
  }
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(Buffer.concat(parts).toString());
  } catch {
    throw new DemoError(400, "Demo isteğini kontrol edin.");
  }
  requireValue(
    body && typeof body === "object" && !Array.isArray(body),
    400,
    "Demo isteğini kontrol edin.",
  );
  return body;
};
function only(b: Record<string, unknown>, extras: string[] = []) {
  requireValue(
    Object.keys(b).every((x) => ["action", "sequence", ...extras].includes(x)),
    400,
    "Bu demoda kişisel bilgi kabul edilmez.",
  );
}
function display(room: Room | null) {
  const actor = room?.actor ?? null;
  const jobs = (room?.jobs ?? seed())
    .filter(
      (j) =>
        actor === "hr" ||
        !j.closed ||
        (actor === "candidate" && j.phase > 0) ||
        (actor === "gate" && j.phase >= 4),
    )
    .map((j) => ({
      ...j,
      phase: actor ? j.phase : 0,
    }));
  return {
    actor,
    sequence: room?.sequence ?? 0,
    display:
      actor === "candidate"
        ? room?.candidate?.login
        : actor
          ? ROLE_USERS[actor].display
          : null,
    profile:
      actor === "candidate" || (actor === "hr" && jobs.some((j) => j.phase > 0))
        ? (room?.candidate?.profile ?? null)
        : null,
    registered: room?.candidate != null,
    jobs,
  };
}
const transitions = {
  apply: ["candidate", 0],
  review: ["hr", 1],
  offer: ["hr", 2],
  accept: ["candidate", 3],
  in: ["candidate", 4],
  out: ["candidate", 5],
  calculate: ["hr", 6],
} as const;
const gatePass = (
  key: Buffer,
  room: string,
  job: number,
  period: number,
  station: number,
) =>
  "BAFRA-" +
  period.toString(36).toUpperCase() +
  "-" +
  station +
  "-" +
  mac(key, "qr:" + room + ":" + job + ":" + period + ":" + station).slice(
    0,
    12,
  );
const WINDOW = 60 * 1000;
function verifyPass(
  key: Buffer,
  room: string,
  job: number,
  now: number,
  pass: unknown,
) {
  if (
    typeof pass !== "string" ||
    !/^BAFRA-[A-Z0-9]+-[12]-[a-zA-Z0-9_-]{12}$/.test(pass)
  )
    return false;
  const period = Math.floor(now / WINDOW);
  for (const station of [1, 2]) {
    if (eq(pass, gatePass(key, room, job, period, station))) return true;
    if (
      now % WINDOW <= 15000 &&
      eq(pass, gatePass(key, room, job, period - 1, station))
    )
      return true;
  }
  return false;
}
function originCheck(req: IncomingMessage) {
  const host = req.headers.host ?? "",
    secure = process.env.VERCEL === "1";
  requireValue(
    /^[a-z0-9.-]+(?::\d+)?$/i.test(host) &&
      req.headers.origin === (secure ? "https://" : "http://") + host &&
      req.headers["x-livestaff-demo"] === "1" &&
      req.headers["sec-fetch-site"] !== "cross-site",
    403,
    "Bu işlem yalnız demo sayfasından yapılabilir.",
  );
}
// A bounded, best-effort per-instance ceiling; no identity/IP is retained.
let counterWindow = -1;
let counterTotal = 0;
const roomAttempts = new Map<string, number>();
function limit(room: string | undefined, now: number) {
  const window = Math.floor(now / 60000);
  if (counterWindow !== window) {
    counterWindow = window;
    counterTotal = 0;
    roomAttempts.clear();
  }
  counterTotal++;
  requireValue(
    counterTotal <= 600,
    429,
    "Demo yoğun. Bir dakika sonra tekrar deneyin.",
  );
  if (!room) return;
  const attempts = (roomAttempts.get(room) ?? 0) + 1;
  roomAttempts.set(room, attempts);
  requireValue(
    attempts <= 60,
    429,
    "Bu odada çok sık işlem yapıldı. Bir dakika bekleyin.",
  );
}
export async function concordeDemo(
  req: IncomingMessage,
  res: ServerResponse,
  operation: string,
  now = Date.now(),
) {
  const secure = process.env.VERCEL === "1";
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.setHeader("Vary", "Cookie");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const reply = (status: number, data: unknown) => {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  };
  try {
    const key = getKey(),
      prior = unpack(req, key, now);
    if (operation === "state" && req.method === "GET")
      return reply(200, display(prior));
    requireValue(
      operation === "action" && req.method === "POST",
      405,
      "İşlem desteklenmiyor.",
    );
    originCheck(req);
    limit(prior?.id, now);
    const b = await safeBody(req),
      action = b.action;
    const room = prior ?? fresh(now);
    requireValue(
      Number.isInteger(b.sequence) && room.sequence === b.sequence,
      409,
      "Demo oturumu yenilenmiş. Sayfayı yenileyin.",
    );
    let receipt: Record<string, unknown> = {};
    if (action === "register") {
      only(b);
      requireValue(
        !room.candidate,
        409,
        "Bu odada örnek aday hesabı zaten var.",
      );
      const code = "TEST-" + randomBytes(9).toString("base64url");
      const login = "aday-" + randomBytes(3).toString("hex");
      room.actor = "candidate";
      room.candidate = {
        login,
        proof: mac(key, "candidate:" + room.id + ":" + code),
        profile: null,
      };
      receipt = { login, code };
    } else if (action === "candidateLogin") {
      only(b, ["login", "code"]);
      requireValue(
        room.candidate &&
          typeof b.login === "string" &&
          typeof b.code === "string" &&
          /^aday-[0-9a-f]{6}$/.test(b.login) &&
          /^TEST-[a-zA-Z0-9_-]{12}$/.test(b.code) &&
          room.candidate.login === b.login &&
          eq(
            room.candidate.proof,
            mac(key, "candidate:" + room.id + ":" + b.code),
          ),
        401,
        "Bu demo odasındaki aday kodu doğrulanamadı.",
      );
      room.actor = "candidate";
    } else if (action === "managerLogin") {
      only(b, ["login", "code"]);
      const actor =
        b.login === ROLE_USERS.hr.login
          ? "hr"
          : b.login === ROLE_USERS.gate.login
            ? "gate"
            : null;
      requireValue(
        actor &&
          typeof b.code === "string" &&
          eq(ROLE_USERS[actor].pass, b.code),
        401,
        "Örnek tesis hesabı doğrulanamadı.",
      );
      room.actor = actor;
    } else if (action === "logout") {
      only(b);
      room.actor = null;
    } else if (action === "reset") {
      only(b);
      room.id = randomBytes(12).toString("base64url");
      room.expires = now + TTL;
      room.actor = null;
      room.candidate = null;
      room.jobs = seed();
    } else if (action === "profile") {
      only(b, ["department", "experience", "availability"]);
      requireValue(
        room.actor === "candidate" && room.candidate,
        401,
        "Örnek aday hesabınıza giriş yapın.",
      );
      requireValue(
        !room.candidate.profile,
        409,
        "Örnek aday profili zaten hazır.",
      );
      requireValue(
        PROFILE.department.some((n) => n === b.department) &&
          PROFILE.experience.some((n) => n === b.experience) &&
          PROFILE.availability.some((n) => n === b.availability),
        400,
        "Üç örnek profil seçeneğini de doldurun.",
      );
      room.candidate.profile = {
        department: b.department,
        experience: b.experience,
        availability: b.availability,
      } as Profile;
    } else if (action === "publish") {
      only(b, ["role", "slot", "seats"]);
      requireValue(
        room.actor === "hr",
        403,
        "Bu işlem için demo İK hesabı gerekli.",
      );
      requireValue(
        room.jobs.length < 10,
        409,
        "Bu odada en çok on örnek ilan bulunabilir.",
      );
      requireValue(
        [0, 1, 2, 3].some((x) => x === b.role) &&
          [0, 1, 2].some((x) => x === b.slot) &&
          [1, 2, 3, 4, 5, 6, 8, 10].some((x) => x === b.seats),
        400,
        "Örnek ilan alanlarını kontrol edin.",
      );
      room.jobs.unshift({
        id: Math.max(...room.jobs.map((j) => j.id)) + 1,
        role: b.role as number,
        slot: b.slot as number,
        seats: b.seats as number,
        phase: 0,
      });
    } else if (action === "close") {
      only(b, ["id"]);
      requireValue(
        room.actor === "hr",
        403,
        "Bu işlem için demo İK hesabı gerekli.",
      );
      const job = room.jobs.find((j) => j.id === b.id);
      requireValue(
        job && job.phase === 0,
        409,
        "Başvuru alan ilan bu testte kapatılamaz.",
      );
      job.closed = true;
    } else if (action === "issue") {
      only(b, ["id", "station"]);
      requireValue(
        room.actor === "gate",
        403,
        "Bu işlem için demo kapı hesabı gerekli.",
      );
      const job = room.jobs.find((j) => j.id === b.id);
      requireValue(
        job &&
          [4, 5].includes(job.phase) &&
          (b.station === 1 || b.station === 2),
        409,
        "Kapı kodu için kabul edilmiş vardiya ve istasyon seçin.",
      );
      const expires = (Math.floor(now / WINDOW) + 1) * WINDOW + 15000;
      const code = gatePass(
        key,
        room.id,
        job.id,
        Math.floor(now / WINDOW),
        b.station,
      );
      receipt = {
        expires,
        code,
        station: b.station,
        image: await QRCode.toDataURL(code, {
          width: 260,
          margin: 3,
          errorCorrectionLevel: "M",
        }),
      };
      return reply(200, { ...display(room), receipt });
    } else if (
      typeof action === "string" &&
      Object.hasOwn(transitions, action)
    ) {
      only(b, action === "in" || action === "out" ? ["id", "code"] : ["id"]);
      const [need, before] = transitions[action as keyof typeof transitions];
      requireValue(
        room.actor === need,
        403,
        need === "candidate"
          ? "Örnek aday hesabınıza giriş yapın."
          : "Bu işlem için demo İK hesabı gerekli.",
      );
      const job = room.jobs.find((j) => j.id === b.id);
      requireValue(job && !job.closed, 404, "Örnek ilan bulunamadı.");
      if (job.phase > before)
        return reply(200, { ...display(room), receipt: { duplicate: true } });
      requireValue(job.phase === before, 409, "Önce önceki adımı tamamlayın.");
      if (action === "apply")
        requireValue(
          room.candidate?.profile,
          409,
          "Önce örnek aday profilini tamamlayın.",
        );
      if (action === "in" || action === "out")
        requireValue(
          verifyPass(key, room.id, job.id, now, b.code),
          409,
          "Kapı kodu yanlış veya süresi doldu.",
        );
      job.phase++;
    } else throw new DemoError(400, "Bilinmeyen demo işlemi.");
    room.sequence++;
    const token = pack(room, key);
    requireValue(
      token.length <= 3300,
      409,
      "Demo alanı doldu; yeni bir test turu başlatın.",
    );
    res.setHeader(
      "Set-Cookie",
      NAME +
        "=" +
        token +
        "; Path=/concorde-demo-api; HttpOnly; SameSite=Strict; Max-Age=" +
        Math.max(1, Math.floor((room.expires - now) / 1000)) +
        (secure ? "; Secure" : ""),
    );
    return reply(200, { ...display(room), receipt });
  } catch (error) {
    return reply(error instanceof DemoError ? error.status : 500, {
      message:
        error instanceof DemoError
          ? error.message
          : "Örnek işlem tamamlanamadı. Yeniden deneyin.",
    });
  }
}
