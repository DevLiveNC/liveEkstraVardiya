import { useState, useEffect } from "react";
import { api, at, Empty, money, type Obj } from "../controls";
import { Line, Panel } from "../ui/Panel";

export function Recommendations({
  worker,
  navigate,
}: {
  worker: boolean;
  navigate: (page: string) => void;
}) {
  const [data, setData] = useState<Obj>(),
    [shift, setShift] = useState(""),
    [retry, setRetry] = useState(0),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setError("");
    void api(shift ? "suggestions?shift=" + shift : "suggestions")
      .then((r) => {
        if (!active) return;
        if (!r) throw Error("Oturumunuzu tekrar açın.");
        setData(r);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [shift, retry]);
  if (data?.enabled === false) return null;
  return (
    <Panel title={worker ? "Vardiya önerileri" : "Planlama önerileri"}>
      <p>
        Bu öneriler {data?.version ?? "pilot"} kurallarına dayanır. Kararı siz
        verirsiniz; sistem başvuru, teklif veya ödeme oluşturmaz.
      </p>
      {error && (
        <p role="alert">
          {error}{" "}
          <button className="quiet" onClick={() => setRetry((n) => n + 1)}>
            Yeniden dene
          </button>
        </p>
      )}
      {!data && !error && <p role="status">Öneriler hesaplanıyor…</p>}
      {data && worker && (
        <p>
          {data.applications} başvuru ·{" "}
          {data.profile === "approved"
            ? "Profil onaylı"
            : "Profil veya İK incelemesi eksik"}
        </p>
      )}
      {data && !worker && (
        <>
          {data.plan ? (
            <p>
              Son 90 gün: {data.plan.sample} örnek vardiya, ortalama{" "}
              {data.plan.avgCapacity} kişilik kontenjan. Bugünkü açık vardiya
              sinyali: {data.plan.suggestedOpenings}.
            </p>
          ) : (
            <p>
              Planlama tahmini için yetersiz veri: en az 3 geçmiş vardiya
              gerekir.
            </p>
          )}
          <label>
            Vardiya
            <select
              value={shift || data.activeShift || ""}
              onChange={(e) => setShift(e.target.value)}
            >
              {!data.openings.length && (
                <option value="">Açık vardiya yok</option>
              )}
              {data.openings.map((r: Obj) => (
                <option key={r.id} value={r.id}>
                  {r.title} · {at(r.start)}
                </option>
              ))}
            </select>
          </label>
          {data.openings
            .filter((r: Obj) => r.id === (shift || data.activeShift))
            .map((r: Obj) => (
              <Line
                key={r.id}
                name={r.title}
                info={
                  r.open +
                  " açık yer · " +
                  r.reserve +
                  " yedek" +
                  (r.estimate != null
                    ? " · Planlanan temel ücret " + money(r.estimate)
                    : "")
                }
              >
                <button className="quiet" onClick={() => navigate("shifts")}>
                  Takvime git
                </button>
              </Line>
            ))}
        </>
      )}
      {data &&
        (!data.rows.length ? (
          <Empty />
        ) : (
          data.rows.map((r: Obj) => (
            <Line
              key={r.id}
              name={r.title}
              info={
                <>
                  {worker && (
                    <>
                      {at(r.start)} · {money(r.rate)}{" "}
                      {r.mode === "hour" ? "/ saat" : "/ vardiya"}
                      <br />
                    </>
                  )}
                  {r.confidence === "insufficient"
                    ? "Yetersiz profil verisi"
                    : r.score + " / 6 kural puanı"}
                  {[...r.reasons, ...r.warnings].map((reason: string) => (
                    <span key={reason}>
                      <br />
                      {reason}
                    </span>
                  ))}
                </>
              }
            >
              {worker ? (
                <a className="job-link" href={"/app/ilanlar/" + r.id}>
                  İlanı incele
                </a>
              ) : (
                <button
                  className="quiet"
                  onClick={() => navigate("applications")}
                >
                  Başvuruları aç
                </button>
              )}
            </Line>
          ))
        ))}
    </Panel>
  );
}
