import { z } from "zod";
import { check, reason, type Body, type Row, type Scope } from "./core.ts";

const summary = z.string().trim().max(800);
const entry = z.string().trim().min(1).max(100);
const careerData = z.object({
  bio: summary,
  experience: summary,
  education: summary,
  skills: z.array(entry).max(20),
  languages: z.array(entry).max(12),
  certificates: z.array(entry).max(12),
  preferences: summary,
  days: z
    .array(z.number().int().min(1).max(7))
    .max(7)
    .transform((days) => [...new Set(days)].sort()),
  visibility: z.enum(["private", "application"]),
  invites: z.boolean().default(false),
});

export function careerFor(s: Scope, id?: string) {
  s.allow("worker", "hr");
  const isWorker = s.user.role === "worker";
  const application = !isWorker && s.get("application", z.uuid().parse(id));
  const owner = application ? application.worker! : s.user.id;
  const profile = s.list("profile").find((r) => r.worker === owner);
  const career = s.list("career").find((r) => r.worker === owner);
  check(
    isWorker || career?.data.visibility === "application",
    "Kariyer profili paylaşılmıyor.",
    404,
  );
  const verified = s
    .list("assignment")
    .filter(
      (r) =>
        r.worker === owner &&
        s
          .list("sheet", r.id)
          .some((h) => h.state === "approved" && h.data.rawOut),
    )
    .map((r) => ({
      id: r.id,
      title: r.data.title,
      end: r.data.end,
      site: s.site.name,
    }));
  return {
    name: profile?.data.name ?? (isWorker ? s.user.name : null),
    selfReported: career
      ? careerData.parse(career.data)
      : {
          bio: "",
          experience: profile?.data.experience ?? "",
          education: "",
          skills:
            typeof profile?.data.skills === "string"
              ? profile.data.skills
                  .split(/[,;]+/)
                  .map((v: string) => v.trim())
                  .filter(Boolean)
                  .slice(0, 20)
              : [],
          languages: [],
          certificates: [],
          preferences: profile?.data.availability ?? "",
          days: [],
          visibility: "private",
          invites: false,
        },
    verified,
    evaluations: isWorker
      ? s
          .list("evaluation")
          .filter((r) => r.worker === owner)
          .map((r) => ({
            id: r.id,
            state: r.state,
            score: r.data.score,
            reason: r.data.reason,
            appeal: r.data.appeal,
            outcome: r.data.outcome,
            title: s.list("assignment").find((a) => a.id === r.parent)?.data
              .title,
          }))
      : [],
    media: isWorker
      ? s
          .list("document")
          .filter(
            (r) =>
              r.worker === owner &&
              r.state !== "archived" &&
              ["avatar", "cover"].includes(r.data.purpose),
          )
          .map((r) => ({ id: r.id, purpose: r.data.purpose }))
      : [],
  };
}

export function careerText(s: Scope) {
  s.allow("worker");
  const cv = careerFor(s),
    d = cv.selfReported;
  return [
    cv.name ?? "Dijital CV",
    "",
    "Çalışan beyanı",
    d.bio,
    "Deneyim: " + d.experience,
    "Eğitim: " + d.education,
    "Beceriler: " + d.skills.join(", "),
    "Diller: " + d.languages.join(", "),
    "Sertifikalar: " + d.certificates.join(", "),
    "Tercihler: " + d.preferences,
    "",
    "Tesisçe doğrulanan vardiyalar",
    ...cv.verified.map(
      (r) =>
        r.title +
        " · " +
        r.site +
        " · " +
        new Intl.DateTimeFormat("tr-TR", {
          dateStyle: "medium",
          timeZone: s.site.zone,
        }).format(r.end),
    ),
  ].join("\n");
}

export function careerAction(s: Scope, b: Body): Row | undefined {
  switch (b.action) {
    case "careerSave": {
      s.allow("worker");
      const data = careerData.parse(b);
      const old = s.list("career").find((r) => r.worker === s.user.id);
      return old
        ? s.update(old, "active", data)
        : s.add("career", "active", data, undefined, s.user.id);
    }
    case "evaluateWorker": {
      s.allow("hr");
      const a = s.get("assignment", z.uuid().parse(b.id));
      check(
        a.worker &&
          s
            .list("sheet", a.id)
            .some((r) => r.state === "approved" && r.data.rawOut),
        "Önce vardiya puantajı tamamlanmalı.",
      );
      check(
        !s.list("evaluation", a.id).length,
        "Bu vardiya zaten değerlendirildi.",
      );
      const r = s.add(
        "evaluation",
        "recorded",
        {
          score: z.number().int().min(1).max(5).parse(b.score),
          reason: reason.parse(b.reason),
          author: s.user.id,
        },
        a,
      );
      s.notify(r, "Vardiya değerlendirmeniz yayınlandı.");
      return r;
    }
    case "appealEvaluation": {
      s.allow("worker");
      const r = s.get("evaluation", z.uuid().parse(b.id), ["recorded"]);
      return s.update(r, "contested", { appeal: reason.parse(b.reason) });
    }
    case "resolveEvaluation": {
      s.allow("hr");
      const r = s.get("evaluation", z.uuid().parse(b.id), ["contested"]);
      check(
        r.data.author !== s.user.id,
        "İtirazı farklı bir İK yetkilisi incelemeli.",
      );
      const resolved = s.update(
        r,
        b.approve === true ? "retracted" : "confirmed",
        { outcome: reason.parse(b.reason) },
      );
      s.notify(r, "Vardiya değerlendirme itirazınız sonuçlandı.");
      return resolved;
    }
  }
}

export function checkMediaAccess(s: Scope, r: Row) {
  if (["avatar", "cover"].includes(r.data.purpose)) {
    check(
      r.worker === s.user.id && s.user.role === "worker",
      "Belge bulunamadı.",
      404,
    );
  }
}
