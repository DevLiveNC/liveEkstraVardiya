import { useState, useEffect } from "react";
import { api, at, Empty, type Obj } from "../../controls";
import { Line, Panel } from "../../ui/Panel";

export function PlatformOverview({
  revision,
  openCompany,
  tier,
  review,
  bulletin,
}: {
  revision: number;
  openCompany?: () => void;
  tier: (r: Obj) => void;
  review: (r: Obj) => void;
  bulletin: (sites: Obj[]) => void;
}) {
  const [data, setData] = useState<Obj>(),
    [page, setPage] = useState(0),
    [retry, setRetry] = useState(0),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setError("");
    void api("platform-overview?page=" + page)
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
  }, [page, revision, retry]);
  const counts = data?.counts;
  const labels: Record<string, string> = {
    permission: "Yetki reddi",
    rateLimit: "İstek sınırı",
    server: "Sunucu hatası",
    invalidRequest: "Geçersiz istek",
  };
  return (
    <>
      <Panel
        title="Platform yönetimi"
        description="Yetkili şirket, tesis ve teslim durumunu özetleyen platform çalışma alanı."
        extra={
          openCompany && (
            <button onClick={openCompany}>Şirket ve tesis oluştur</button>
          )
        }
      >
        <p>
          Sentetik pilot · Bu rol çalışan adı, belge, konuşma içeriği veya
          bordro göstermez.
        </p>
        {error && (
          <p role="alert">
            {error}{" "}
            <button className="quiet" onClick={() => setRetry((n) => n + 1)}>
              Yeniden dene
            </button>
          </p>
        )}
        {!data && !error && <p role="status">Platform durumu yükleniyor…</p>}
        {counts && (
          <div className="hotel-figures">
            {[
              [counts.companies, "Şirket"],
              [counts.sites, "Tesis"],
              [counts.deliveryPending, "Teslim sırası"],
              [counts.deliveryExhausted, "Tekrar sınırına ulaştı"],
            ].map(([n, label]) => (
              <div key={label} className="hotel-metric">
                <span>{label}</span>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
        )}
      </Panel>
      {data && (
        <>
          <Panel title="Tesisler ve pilot paketler" description="Sayfalanan tesis kayıtları ve etkin pilot paketleri.">
            {!data.sites.length && <Empty />}
            {data.sites.map((r: Obj) => (
              <Line
                key={r.id}
                name={r.name + " · " + r.company}
                info={
                  r.members +
                  " üye · " +
                  r.shifts +
                  " açık vardiya · " +
                  r.support +
                  " destek konuşması · Öneriler " +
                  (r.recommendations ? "açık" : "kapalı") +
                  " · " +
                  r.tier
                }
              >
                <button className="quiet" onClick={() => tier(r)}>
                  Pilot paketi değiştir
                </button>
              </Line>
            ))}
            {data.counts.sites > 20 && (
              <div className="career-actions">
                <button
                  className="quiet"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Önceki tesisler
                </button>
                <button
                  className="quiet"
                  disabled={(page + 1) * 20 >= data.counts.sites}
                  onClick={() => setPage(page + 1)}
                >
                  Sonraki tesisler
                </button>
              </div>
            )}
            <p>
              Başlangıç: {data.limits.starter.members} üye /{" "}
              {data.limits.starter.sites} tesis. Pilot:{" "}
              {data.limits.pilot.members} üye / {data.limits.pilot.sites} tesis.
              Ücret alınmaz.
            </p>
          </Panel>
          <Panel title="Pilot başvuruları" description="Gelen sentetik başvuruların inceleme durumu.">
            {!data.requests.length && <Empty />}
            {data.requests.map((r: Obj) => (
              <Line
                key={r.id}
                name={r.sample_name}
                info={
                  r.category +
                  " · " +
                  r.facility_count +
                  " tesis · " +
                  at(r.created)
                }
                state={r.reviewed ? "resolved" : "pending"}
              >
                {!r.reviewed && (
                  <button className="quiet" onClick={() => review(r)}>
                    İncelendi olarak işaretle
                  </button>
                )}
              </Line>
            ))}
          </Panel>
          <Panel
            title="Sistem duyuruları"
            description="Mevcut duyuruların hedefi ve sona erme zamanı."
            extra={
              <button onClick={() => bulletin(data.sites)}>
                Yeni sistem duyurusu
              </button>
            }
          >
            {!data.notices.length && <Empty />}
            {data.notices.map((r: Obj) => (
              <Line key={r.id} name={r.body} info={"Bitiş: " + at(r.expires)} />
            ))}
          </Panel>
          <Panel title="Sağlık ve entegrasyonlar" description="İzinli sistem sağlığı ve yerel test entegrasyon durumu.">
            <Line
              name="İzole PostgreSQL"
              info={
                data.health.db === "ready"
                  ? data.health.dbMs + " ms · yönetim sorgusu"
                  : "Veri yok"
              }
            />
            <Line
              name="Bildirim ve ödeme"
              info="Yerel test teslimi; gerçek banka, SMS, e-posta ve push kapalı."
            />
            <h3>Bu süreçte görülen hata sınıfları</h3>
            {!Object.keys(data.health.errors).length && <Empty />}
            {Object.entries(data.health.errors).map(([k, v]) => (
              <Line
                key={k}
                name={labels[k] ?? k}
                info={(v as Obj).count + " · " + at((v as Obj).last)}
              />
            ))}
          </Panel>
        </>
      )}
    </>
  );
}
