import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../controls";
import { useSubmission } from "../auth/Submission";

const steps = [
  [
    [
      "region",
      "Bölge",
      ["Lefkoşa", "Girne", "Gazimağusa", "İskele", "Güzelyurt", "Lefke"],
    ],
    [
      "specialty",
      "İş alanı",
      [
        "Banket servisi",
        "Mutfak",
        "Karşılama",
        "Kat hizmetleri",
        "Etkinlik desteği",
      ],
    ],
    [
      "experience",
      "Deneyim",
      ["İlk vardiya", "1 sezondan az", "1–2 sezon", "3+ sezon"],
    ],
  ],
  [
    ["language", "Dil", ["Türkçe", "Türkçe ve İngilizce", "İngilizce"]],
    ["availability", "Müsaitlik", ["Gündüz", "Akşam", "Hafta sonu", "Esnek"]],
    ["transport", "Ulaşım", ["Kendi ulaşımım", "Servis tercih ederim"]],
  ],
  [
    [
      "credential",
      "Sentetik belge beyanı",
      ["Örnek belge yok", "Örnek sertifika beyanı"],
    ],
  ],
] as const;
type Draft = {
  step: number;
  submitted: boolean;
  locked: boolean;
  data: Record<string, Record<string, string | boolean>>;
};

export function Onboarding({ done }: { done: () => void }) {
  const [draft, setDraft] = useState<Draft>();
  const { busy, submit: withSubmission } = useSubmission();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let current = true;
    void api("onboarding")
      .then((d) => {
        if (current) {
          if (!d) throw Error("Oturumunuzu tekrar açın.");
          setDraft(d);
          setError("");
        }
      })
      .catch((e: Error) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [revision]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft || busy) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const fields =
      draft.step === 2
        ? { ...values, consent: values.consent === "on" }
        : values;
    setError("");
    await withSubmission(async () => {
      try {
        const result = await api("act", {
          action: "saveOnboarding",
          step: draft.step,
          fields,
        });
        if (!result?.id) throw Error("Adım kaydedilemedi.");
        if (result.submitted) done();
        else {
          setDraft(undefined);
          setRevision((n) => n + 1);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Adım kaydedilemedi.");
      }
    });
  }
  if (error && !draft)
    return (
      <div role="alert">
        {error}{" "}
        <button onClick={() => setRevision((n) => n + 1)}>Yeniden dene</button>
      </div>
    );
  if (!draft) return <p role="status">Profil adımı yükleniyor…</p>;
  if (draft.locked || draft.submitted)
    return <p role="status">Bu tesis için profil adımları tamamlandı.</p>;
  const labels = Object.fromEntries(
    steps.flat().map(([name, label]) => [name, label]),
  );
  return (
    <section className="panel onboarding-panel">
      <header>
        <h2>Çalışan profili başlangıcı</h2>
        <small>{draft.step + 1} / 4</small>
      </header>
      <p>
        Yalnız sentetik seçimler kullanın. Taslak bu tesis hesabınızda saklanır.
      </p>
      <ol className="onboarding-steps" aria-label="Profil adımları">
        {[
          "İş bilgileri",
          "Dil ve uygunluk",
          "Belge beyanı",
          "Özet ve gönderim",
        ].map((label, index) => (
          <li
            key={label}
            aria-current={index === draft.step ? "step" : undefined}
            data-done={index < draft.step ? "" : undefined}
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>
      <form key={draft.step} onSubmit={submit} aria-busy={busy}>
        <fieldset disabled={busy}>
          {steps[draft.step]?.map(([key, label, options]) => (
            <label key={key}>
              {label}
              <select name={key} required defaultValue="">
                <option value="" disabled>
                  Seçin
                </option>
                {options.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
          {draft.step === 2 && (
            <label className="check">
              <input name="consent" type="checkbox" required /> Pilot profilimin
              bu tesisteki yetkili İK birimi tarafından görüleceğini anladım.
            </label>
          )}
          {draft.step === 3 && (
            <dl>
              {Object.values(draft.data)
                .flatMap(Object.entries)
                .filter(([key]) => key !== "consent")
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{labels[key]}</dt>
                    <dd>{String(value)}</dd>
                  </div>
                ))}
            </dl>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button disabled={busy}>
            {busy
              ? "Kaydediliyor…"
              : draft.step === 3
                ? "İK incelemesine gönder"
                : "Kaydet ve devam et"}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
