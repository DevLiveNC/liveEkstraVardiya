import { useState, useEffect } from "react";
import { api, at, Empty, money, when, type Obj } from "../../controls";
import { download } from "../../Actions";
import { Line, Panel } from "../../ui/Panel";

const names: Record<string, string> = {
  estimate: "Tahmini",
  approved: "Onaylı",
  pending: "Ödeme bekliyor",
  paid: "Ödendi",
  failed: "Başarısız",
};
const transferNames: Record<string, string> = {
  preparing: "Hazırlanıyor",
  approved: "Onaylı",
  sent: "Test sonucu bekleniyor",
  paid: "Ödendi",
  failed: "Başarısız",
  retry: "Yeniden deneme onaylı",
  review: "İncelemede",
  void: "İptal",
};

export function Earnings({ revision }: { revision: number }) {
  const [values, setValues] = useState({ from: "", to: "" }),
    [filter, setFilter] = useState(values),
    [state, setState] = useState(""),
    [data, setData] = useState<Obj>(),
    [retry, setRetry] = useState(0),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState("");
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError("");
    const qs = new URLSearchParams(Object.entries(filter).filter(([, v]) => v));
    void api("worker-earnings?" + qs)
      .then((r) => {
        if (!r) throw Error("Oturumunuzu tekrar açın.");
        if (mounted) {
          setData(r);
          setValues({ from: r.from, to: r.to });
        }
      })
      .catch((e: Error) => {
        if (mounted) setError(e.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [filter, retry, revision]);
  async function file(row: Obj) {
    setBusy(row.id);
    setError("");
    try {
      await download("receipt", row.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  const rows =
    data?.rows.filter((r: Obj) => !state || r.status === state) ?? [];
  return (
    <>
      <Panel title="Kazanç özeti">
        <form
          className="hotel-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setFilter({ ...values });
          }}
        >
          <label>
            Başlangıç
            <input
              type="date"
              value={values.from}
              onChange={(e) => setValues({ ...values, from: e.target.value })}
            />
          </label>
          <label>
            Bitiş
            <input
              type="date"
              min={values.from || undefined}
              value={values.to}
              onChange={(e) => setValues({ ...values, to: e.target.value })}
            />
          </label>
          <button disabled={loading}>Tarihi uygula</button>
        </form>
        {loading && <p role="status">Kazançlar yükleniyor…</p>}
        {error && (
          <p role="alert">
            {error}{" "}
            <button className="quiet" onClick={() => setRetry((n) => n + 1)}>
              Yeniden dene
            </button>
          </p>
        )}
        {data && (
          <div className="hotel-figures">
            {Object.entries(names).map(([key, title]) => (
              <button
                type="button"
                className="hotel-metric"
                aria-pressed={key === state}
                onClick={() => setState(state === key ? "" : key)}
                key={key}
              >
                <span>{title}</span>
                <strong>{money(data.totals[key])}</strong>
              </button>
            ))}
          </div>
        )}
        <p>
          Her hakediş tek bir durumda sayılır. Test dosyası oluşturmak, ödemenin
          yapıldığı anlamına gelmez.
        </p>
      </Panel>
      <Panel
        title="Ödeme dökümü"
        extra={
          state ? (
            <button className="quiet" onClick={() => setState("")}>
              Tüm durumlar
            </button>
          ) : null
        }
      >
        {!rows.length && !loading && <Empty />}
        {rows.map((r: Obj) => (
          <Line
            key={r.id}
            name={r.title + " · " + money(r.amount)}
            state={r.status === "pending" ? "paymentPending" : r.status}
            info={
              <>
                {when(r)} · {r.minutes} dk
                <br />
                Brüt {money(r.gross)} · Prim {money(r.premium)} · Ek{" "}
                {money(r.addition)} · Kesinti {money(r.deduction)} · Net{" "}
                {money(r.net)}
                <br />
                Kural sürümü {r.version}
                {r.history.length > 0 && (
                  <details>
                    <summary>Test ödeme geçmişi</summary>
                    {r.history.map((v: Obj) => (
                      <p key={v.reference}>
                        {transferNames[v.status] ?? v.status} · {at(v.at)} ·{" "}
                        {v.reference}
                      </p>
                    ))}
                  </details>
                )}
              </>
            }
          >
            {r.receipt && (
              <button
                className="quiet"
                disabled={Boolean(busy)}
                onClick={() => void file(r)}
              >
                Test dekontunu indir
              </button>
            )}
          </Line>
        ))}
      </Panel>
    </>
  );
}
