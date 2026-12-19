import { z } from "zod";
import { check, settings, type Body, type Scope } from "./core.ts";

const inputs = [
  z
    .object({
      region: z.enum([
        "Lefkoşa",
        "Girne",
        "Gazimağusa",
        "İskele",
        "Güzelyurt",
        "Lefke",
      ]),
      specialty: z.enum([
        "Banket servisi",
        "Mutfak",
        "Karşılama",
        "Kat hizmetleri",
        "Etkinlik desteği",
      ]),
      experience: z.enum([
        "İlk vardiya",
        "1 sezondan az",
        "1–2 sezon",
        "3+ sezon",
      ]),
    })
    .strict(),
  z
    .object({
      language: z.enum(["Türkçe", "Türkçe ve İngilizce", "İngilizce"]),
      availability: z.enum(["Gündüz", "Akşam", "Hafta sonu", "Esnek"]),
      transport: z.enum(["Kendi ulaşımım", "Servis tercih ederim"]),
    })
    .strict(),
  z
    .object({
      credential: z.enum(["Örnek belge yok", "Örnek sertifika beyanı"]),
      consent: z.literal(true),
    })
    .strict(),
] as const;
const save = z
  .object({
    action: z.literal("saveOnboarding"),
    step: z.number().int().min(0).max(3),
    fields: z.record(z.string(), z.unknown()),
  })
  .strict();

function localWorker(s: Scope) {
  check(
    !settings.preview,
    "Bu işlem yalnız yerel sentetik pilotta kullanılabilir.",
    403,
  );
  s.allow("worker");
}

export async function getOnboarding(s: Scope) {
  localWorker(s);
  const draft = (
    await s.q.query(
      "select step,submitted,data from worker_onboarding where site=$1 and worker=$2",
      [s.site.id, s.user.id],
    )
  ).rows[0];
  const profile = s.list("profile").find((r) => r.worker === s.user.id);
  return {
    ...(draft ?? { step: 0, submitted: false, data: {} }),
    locked: profile?.state === "approved",
  };
}

export async function saveOnboarding(s: Scope, raw: Body) {
  const b = save.parse(raw),
    prev = await getOnboarding(s);
  check(
    !prev.locked && !prev.submitted,
    "Bu profil için tanıtım süreci tamamlandı.",
    409,
  );
  check(
    b.step === prev.step,
    "Adım değişti. Devam etmeden önce sayfayı yenileyin.",
    409,
  );
  if (b.step === 3) {
    z.object({}).strict().parse(b.fields);
    const data = {
      ...inputs[0].parse(prev.data[0]),
      ...inputs[1].parse(prev.data[1]),
      ...inputs[2].parse(prev.data[2]),
    };
    const values = {
      name: s.user.name,
      contact: "demo@example.invalid",
      checks: false,
      experience: data.experience,
      skills: data.specialty,
      availability: data.availability,
      region: data.region,
      language: data.language,
      transport: data.transport,
      onboardingCredential: data.credential,
    };
    const profile = s.list("profile").find((r) => r.worker === s.user.id);
    if (profile) s.update(profile, "pending", values);
    else s.add("profile", "pending", values, undefined, s.user.id);
    await s.q.query(
      "update worker_onboarding set submitted=true,data='{}',updated=now() where site=$1 and worker=$2",
      [s.site.id, s.user.id],
    );
    return { id: s.user.id, submitted: true };
  }
  const fields = inputs[b.step].parse(b.fields);
  await s.q.query(
    `insert into worker_onboarding(site,worker,step,data) values($1,$2,$3,$4)
     on conflict(site,worker) do update set step=excluded.step,data=excluded.data,updated=now()`,
    [s.site.id, s.user.id, b.step + 1, { ...prev.data, [b.step]: fields }],
  );
  return { id: s.user.id, step: b.step + 1 };
}
