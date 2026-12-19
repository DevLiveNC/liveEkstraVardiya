import { useEffect, useState } from "react";
import { api, Badge, Empty, at, money, when, type Obj } from "../../controls";
import { states } from "../../tr";
import { Line, Panel } from "../../ui/Panel";

const historyLabel: Record<string, string> = {
  apply: "Başvuru gönderildi",
  decide: "İK değerlendirdi",
  respond: "Teklif yanıtlandı",
  withdrawApplication: "Başvuru geri çekildi",
  expire: "Teklifin süresi doldu",
  cancel: "Vardiya iptal edildi",
  absent: "Vardiya katılım durumu güncellendi",
};

export function ApplicationList({
  rows,
  shift,
}: {
  rows: Obj[];
  shift: (id: string) => Obj | undefined;
}) {
  const [filter, setFilter] = useState("");
  const displayed = rows.filter((r) => !filter || r.state === filter);
  return (
    <Panel
      title="Başvurularım"
      extra={
        <label>
          Durum
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tümü</option>
            {[...new Set(rows.map((r) => r.state))].map((s) => (
              <option key={s} value={s}>
                {states[s] ?? s}
              </option>
            ))}
          </select>
        </label>
      }
    >
      {!displayed.length && <Empty />}
      {displayed.map((r) => (
        <Line
          key={r.id}
          name={shift(r.parent)?.data.title ?? "Vardiya"}
          info={"Başvuru: " + at(r.created)}
          state={r.state}
        >
          <a className="job-link" href={"/app/basvurular/" + r.id}>
            Başvuruyu incele
          </a>
        </Line>
      ))}
    </Panel>
  );
}

export function ApplicationDetail({
  id,
  revision,
  withdraw,
  contact,
}: {
  id: string;
  revision: number;
  withdraw: (r: Obj) => void;
  contact: (r: Obj) => void;
}) {
  const [row, setRow] = useState<Obj>(),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setRow(undefined);
    setError("");
    void api("application/" + id)
      .then((r) => {
        if (!active) return;
        if (!r?.id) throw Error("Oturumunuzu tekrar açın.");
        setRow(r);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, revision, retry]);
  return (
    <>
      <a className="job-link" href="/app/basvurular">
        ‹ Başvurularıma dön
      </a>
      {error ? (
        <div role="alert">
          {error}{" "}
          <button className="quiet" onClick={() => setRetry((n) => n + 1)}>
            Yeniden dene
          </button>
        </div>
      ) : !row ? (
        <p role="status">Başvuru yükleniyor…</p>
      ) : (
        <>
          <Panel title={row.title} extra={<Badge state={row.state} />}>
            <Line
              name={row.venue}
              info={when(row) + " · Başvuru " + at(row.created)}
            >
              {row.canWithdraw && (
                <button className="quiet" onClick={() => withdraw(row)}>
                  Başvuruyu geri çek
                </button>
              )}
              <button className="quiet" onClick={() => contact(row)}>
                Başvuru hakkında mesaj
              </button>
              <a className="job-link" href="/app/teklifler">
                Tekliflerime git
              </a>
            </Line>
          </Panel>
          <Panel title="Teklif geçmişi">
            {!row.offers.length && <Empty />}
            {row.offers.map((o: Obj) => (
              <Line
                key={o.id}
                name={o.title}
                state={o.state}
                info={
                  money(o.rate) +
                  (o.mode === "hour" ? " / saat" : " / vardiya") +
                  " · Son teyit " +
                  at(o.deadline)
                }
              />
            ))}
          </Panel>
          <Panel title="Başvuru geçmişi">
            {!row.history.length && <Empty />}
            {row.history.map((h: Obj) => (
              <Line
                key={h.id}
                name={historyLabel[h.action] ?? "Durum güncellendi"}
                info={at(h.at)}
              />
            ))}
          </Panel>
        </>
      )}
    </>
  );
}

export function OfferHistory({
  offers,
  now,
  respond,
}: {
  offers: Obj[];
  now: number;
  respond: (row: Obj, accept: boolean) => void;
}) {
  return (
    <Panel title="Tekliflerim">
      {!offers.length && <Empty />}
      {offers.map((o) => {
        const current = o.state === "sent" && o.data.deadline > now,
          state = !current && o.state === "sent" ? "expired" : o.state;
        const terms = o.data.terms;
        return (
          <Line
            key={o.id}
            name={terms.title}
            info={
              when(terms) +
              " · " +
              money(terms.rate) +
              (terms.mode === "hour" ? " / saat" : " / vardiya") +
              " · Son teyit " +
              at(o.data.deadline)
            }
            state={state}
          >
            {current && (
              <>
                <button onClick={() => respond(o, true)}>Kabul et</button>
                <button className="quiet" onClick={() => respond(o, false)}>
                  Reddet
                </button>
              </>
            )}
            <a className="job-link" href={"/app/basvurular/" + o.parent}>
              {states[state] ?? "Durum"} · Başvuru
            </a>
          </Line>
        );
      })}
    </Panel>
  );
}
