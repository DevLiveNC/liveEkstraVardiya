import { z } from "zod";
import { check, type Body, type Scope } from "./core.ts";
import { eligible, workforce } from "./work.ts";

export function talentPool(s: Scope, query: unknown) {
  s.allow("hr");
  const input = z
    .object({
      q: z.string().trim().max(80).optional(),
      status: z.enum(["pending", "approved", "returned"]).optional(),
      group: z.string().trim().max(60).optional(),
      view: z
        .enum(["all", "favorite", "previous", "reserve", "invite"])
        .default("all"),
      page: z.coerce.number().int().min(0).max(5000).default(0),
    })
    .parse(query);
  const known = new Map(
    s
      .list("talent")
      .filter((r) => r.state === "active")
      .map((r) => [r.worker, r.data]),
  );
  const optIn = new Set(
    s
      .list("career")
      .filter((r) => r.state === "active" && r.data.invites === true)
      .map((r) => r.worker),
  );
  const finished = new Set(
    s
      .list("sheet")
      .filter((r) => r.state === "approved" && r.data.rawOut)
      .map((r) => r.worker),
  );
  const waiting = new Set(
    s
      .list("application")
      .filter((r) => r.state === "reserve")
      .map((r) => r.worker),
  );
  const records = s
    .list("profile")
    .filter(
      (r) => r.worker && ["pending", "approved", "returned"].includes(r.state),
    )
    .map((r) => ({
      id: r.id,
      name: r.data.name,
      state: r.state,
      experience: r.data.experience,
      skills: r.data.skills,
      favorite: known.get(r.worker)?.favorite === true,
      group: known.get(r.worker)?.group ?? "",
      note: known.get(r.worker)?.note ?? "",
      previous: finished.has(r.worker),
      reserve: waiting.has(r.worker),
      invites: optIn.has(r.worker),
    }));
  function matches(r: (typeof records)[number]) {
    const term = input.q?.toLocaleLowerCase("tr");
    return (
      (!term ||
        [r.name, r.skills, r.experience].some((v) =>
          String(v ?? "")
            .toLocaleLowerCase("tr")
            .includes(term),
        )) &&
      (!input.status || r.state === input.status) &&
      (!input.group || r.group === input.group) &&
      (input.view === "all" ||
        (input.view === "invite" ? r.invites : r[input.view]))
    );
  }
  const enabled = records
    .filter(matches)
    .sort(
      (a, b) =>
        Number(b.favorite) - Number(a.favorite) ||
        String(a.name).localeCompare(String(b.name), "tr") ||
        a.id.localeCompare(b.id),
    );
  const shifts = s
    .list("shift")
    .filter((r) => r.state === "published" && r.data.deadline > s.now)
    .sort((a, b) => a.data.start - b.data.start)
    .slice(0, 100)
    .map((r) => ({ id: r.id, title: r.data.title, start: r.data.start }));
  return {
    rows: enabled.slice(input.page * 20, (input.page + 1) * 20),
    total: enabled.length,
    groups: [...new Set(records.map((r) => r.group).filter(Boolean))].sort(),
    shifts,
  };
}

export async function hrAction(s: Scope, b: Body) {
  switch (b.action) {
    case "talentEdit": {
      s.allow("hr");
      const profile = s.get("profile", z.uuid().parse(b.id), [
        "pending",
        "approved",
        "returned",
      ]);
      check(profile.worker, "Aday bulunamadı.", 404);
      const data = z
        .object({
          favorite: z.boolean(),
          group: z.string().trim().max(60),
          note: z.string().trim().max(400),
        })
        .parse(b);
      const old = s
        .list("talent")
        .find((r) => r.worker === profile.worker && r.state === "active");
      return old
        ? s.update(old, "active", data)
        : s.add("talent", "active", data, profile);
    }
    case "inviteWorker": {
      s.allow("hr");
      const profile = s.get("profile", z.uuid().parse(b.id), ["approved"]);
      const shift = s.get("shift", z.uuid().parse(b.shift), ["published"]);
      check(profile.worker, "Aday bulunamadı.", 404);
      check(
        s
          .list("career")
          .some(
            (r) =>
              r.worker === profile.worker &&
              r.state === "active" &&
              r.data.invites === true,
          ),
        "Bu aday vardiya daveti almaya izin vermiyor.",
      );
      check(shift.data.deadline > s.now, "İlan başvurulara kapandı.");
      check(
        !s
          .list("application", shift.id)
          .some((r) => r.worker === profile.worker),
        "Aday bu vardiyaya zaten başvurmuş.",
      );
      check(
        !s
          .list("invitation", shift.id)
          .some((r) => r.worker === profile.worker),
        "Aday bu vardiyaya zaten davet edilmiş.",
      );
      eligible(s, profile.worker, shift);
      const r = s.add(
        "invitation",
        "sent",
        {
          title: shift.data.title,
          venue: shift.data.venue,
          start: shift.data.start,
          end: shift.data.end,
          deadline: shift.data.deadline,
        },
        shift,
        profile.worker,
      );
      s.notify(r, "Vardiya daveti: " + shift.data.title);
      return r;
    }
    case "respondInvite": {
      s.allow("worker");
      const inv = s.get("invitation", z.uuid().parse(b.id), ["sent"]);
      if (b.accept === true) {
        const shift = s.get("shift", inv.parent!, ["published"]);
        check(shift.data.deadline > s.now, "Vardiyaya başvuru süresi doldu.");
        check(
          s
            .list("career")
            .some(
              (r) =>
                r.worker === s.user.id &&
                r.state === "active" &&
                r.data.invites === true,
            ),
          "Profilinizde davetleri kapattınız.",
        );
        const existing = s
          .list("application", shift.id)
          .find((r) => r.worker === s.user.id);
        check(!existing, "Bu vardiya için zaten bir başvuru kaydınız var.");
        const application = await workforce(s, {
          action: "apply",
          id: shift.id,
        });
        check(application, "Başvuru oluşturulamadı.");
        s.audit("apply", application);
        return s.update(inv, "accepted", { application: application.id });
      }
      return s.update(inv, "declined");
    }
  }
}
