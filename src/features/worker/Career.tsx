import { useEffect, useState, type FormEvent } from "react";
import { api, at, Empty, type Obj } from "../../controls";
import { Line, Panel } from "../../ui/Panel";

const weekdays = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const paragraphs = {
  bio: "Mesleki biyografi",
  experience: "Deneyim",
  education: "Eğitim",
  preferences: "Çalışma tercihleri",
};
const keywords = {
  skills: "Beceriler",
  languages: "Diller",
  certificates: "Sertifikalar",
};
function loadImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () =>
      resolve(String(reader.result).split(",")[1]),
    );
    reader.addEventListener("error", () => reject(Error("Dosya okunamadı.")));
    reader.readAsDataURL(file);
  });
}
export function Career({
  application,
  appeal,
  revision = 0,
}: {
  application?: string;
  appeal?: (row: Obj) => void;
  revision?: number;
}) {
  const [cv, setCv] = useState<Obj>(),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [edit, setEdit] = useState(false),
    [busy, setBusy] = useState(false),
    [reload, setReload] = useState(0);
  const [media, setMedia] = useState<Record<string, string>>({});
  useEffect(() => {
    let mounted = true;
    setError("");
    setMedia({});
    void api("career" + (application ? "/" + application : ""))
      .then(async (v) => {
        if (!mounted) return;
        if (!v) throw Error("Oturumunuzu tekrar açın.");
        setCv(v);
        const urls: Record<string, string> = {};
        for (const { id, purpose } of v.media) {
          const link = await api("act", { action: "link", id });
          if (link?.link) urls[purpose] = link.link;
        }
        if (mounted) setMedia(urls);
      })
      .catch((e: Error) => {
        if (mounted) setError(e.message);
      });
    return () => {
      mounted = false;
    };
  }, [application, reload, revision]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const fields = Object.fromEntries(
        Object.keys(paragraphs).map((k) => [k, form.get(k)]),
      );
      const lists = Object.fromEntries(
        Object.keys(keywords).map((k) => [
          k,
          String(form.get(k) ?? "")
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean),
        ]),
      );
      const done = await api("act", {
        action: "careerSave",
        ...fields,
        ...lists,
        days: form.getAll("day").map(Number),
        visibility: form.get("visibility"),
        invites: form.get("invites") === "on",
      });
      if (!done) throw Error("Oturumunuzu tekrar açın.");
      setReload((n) => n + 1);
      setEdit(false);
      setStatus("Kariyer profiliniz kaydedildi.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function upload(file: File, purpose: "avatar" | "cover") {
    setError("");
    setStatus("");
    if (
      file.size > 2097152 ||
      !["image/jpeg", "image/png"].includes(file.type)
    ) {
      setError("En fazla 2 MB JPG veya PNG seçin.");
      return;
    }
    setBusy(true);
    try {
      if (
        !(await api("act", {
          action: "document",
          image: await loadImage(file),
          title: purpose === "avatar" ? "Profil fotoğrafı" : "Kapak fotoğrafı",
          purpose,
        }))
      )
        throw Error("Oturumunuzu tekrar açın.");
      setStatus("Fotoğraf kaydedildi.");
      setReload((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const d = cv?.selfReported;
  return (
    <Panel
      title="Dijital kariyer profili"
      extra={
        !application &&
        d && (
          <button className="quiet" onClick={() => setEdit(!edit)}>
            {edit ? "Düzenlemeyi kapat" : "Kariyer profilini düzenle"}
          </button>
        )
      }
    >
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {!cv && !error && <p role="status">Kariyer profili yükleniyor…</p>}
      {d && cv && (
        <>
          {!application && (
            <>
              <div className="career-media">
                {media.cover && (
                  <img
                    className="career-cover"
                    src={media.cover}
                    alt="Kapak fotoğrafı"
                  />
                )}
                {media.avatar && (
                  <img
                    className="career-avatar"
                    src={media.avatar}
                    alt="Profil fotoğrafı"
                  />
                )}
              </div>
              <div className="career-actions">
                <a className="job-link" href="/api/career-download" download>
                  CV dosyasını indir
                </a>
                <span>
                  {d.visibility === "application"
                    ? "Bu tesiste başvurduğunuz vardiyaların İK ekibiyle paylaşılır."
                    : "Yalnız siz görebilirsiniz."}
                </span>
              </div>
            </>
          )}
          {edit && !application ? (
            <form className="career-form" onSubmit={(e) => void save(e)}>
              {Object.entries(paragraphs).map(([k, label]) => (
                <label key={k}>
                  {label}
                  <textarea
                    name={k}
                    maxLength={800}
                    defaultValue={d[k]}
                    rows={2}
                  />
                </label>
              ))}
              {Object.entries(keywords).map(([k, label]) => (
                <label key={k}>
                  {label} (virgülle ayırın)
                  <input
                    name={k}
                    maxLength={1800}
                    defaultValue={d[k].join(", ")}
                  />
                </label>
              ))}
              <fieldset>
                <legend>Haftalık müsaitlik</legend>
                <div className="career-days">
                  {weekdays.map((label, i) => (
                    <label className="check" key={label}>
                      <input
                        type="checkbox"
                        name="day"
                        value={i + 1}
                        defaultChecked={d.days.includes(i + 1)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label>
                Görünürlük
                <select name="visibility" defaultValue={d.visibility}>
                  <option value="private">Yalnız ben</option>
                  <option value="application">Başvurduğum tesiste İK</option>
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  name="invites"
                  defaultChecked={d.invites}
                />{" "}
                Bu tesisten vardiya daveti almak istiyorum
              </label>
              <label>
                Profil fotoğrafı
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  disabled={busy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void upload(f, "avatar");
                  }}
                />
              </label>
              <label>
                Kapak fotoğrafı
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  disabled={busy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void upload(f, "cover");
                  }}
                />
              </label>
              <button disabled={busy}>
                {busy ? "İşleniyor…" : "Kariyer profilini kaydet"}
              </button>
            </form>
          ) : (
            <>
              <Line
                name={cv.name ?? "Çalışan"}
                info="Aşağıdaki bilgiler çalışan beyanıdır."
              />
              {Object.entries(paragraphs).map(
                ([k, label]) =>
                  d[k] && <Line key={k} name={label} info={d[k]} />,
              )}
              {Object.entries(keywords).map(
                ([k, label]) =>
                  d[k].length > 0 && (
                    <Line key={k} name={label} info={d[k].join(", ")} />
                  ),
              )}
              {d.days.length > 0 && (
                <Line
                  name="Haftalık müsaitlik"
                  info={d.days.map((n: number) => weekdays[n - 1]).join(", ")}
                />
              )}
            </>
          )}
          <h3>Tesisçe doğrulanan vardiyalar</h3>
          {!cv.verified.length && <Empty />}
          {cv.verified.map((r: Obj) => (
            <Line
              key={r.id}
              name={r.title}
              info={r.site + " · " + at(r.end, "dd LLL yyyy")}
            />
          ))}
          {!application && (
            <>
              <h3>Değerlendirmeler</h3>
              {!cv.evaluations.length && <Empty />}
              {cv.evaluations.map((r: Obj) => (
                <Line
                  key={r.id}
                  name={(r.title ?? "Vardiya") + " · " + r.score + "/5"}
                  info={[r.reason, r.appeal, r.outcome]
                    .filter(Boolean)
                    .join(" · ")}
                  state={r.state}
                >
                  {r.state === "recorded" && appeal && (
                    <button className="quiet" onClick={() => appeal(r)}>
                      Değerlendirmeye itiraz et
                    </button>
                  )}
                </Line>
              ))}
            </>
          )}
        </>
      )}
    </Panel>
  );
}
