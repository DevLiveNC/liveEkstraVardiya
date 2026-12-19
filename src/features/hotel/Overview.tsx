import { useState, useEffect, type FormEvent } from "react";
import { ArrowUpRight, Building2, CircleAlert, UsersRound } from "lucide-react";
import { api, at, Empty, money, type Obj } from "../../controls";
import { Panel } from "../../ui/Panel";
const figures = [
  ["shifts", "Planlanan vardiya", "shifts"],
  ["pendingShifts", "Yayın onayı bekliyor", "operations"],
  ["operations", "Vardiya talepleri", "operations"],
  ["onsite", "Şu an tesiste", "attendance"],
  ["attended", "Giriş yapan çalışan", "attendance"],
  ["absent", "Gelmedi", "attendance"],
  ["applicants", "Başvuru bekliyor", "applications"],
  ["pendingSheets", "Puantaj kontrolü", "attendance"],
  ["pendingReviews", "Açık inceleme", "review"],
  ["approvedOvertime", "Onaylı fazla mesai", "reports"],
  ["plannedCost", "Planlanan temel ücret", "reports"],
];
export function HotelOverview({
  c,
  navigate,
  tabs,
  selectSite,
}: {
  c: Obj;
  navigate: (p: string) => void;
  tabs: string[];
  selectSite: (x: Obj) => void;
}) {
  const today = at(c.now, "yyyy-MM-dd");
  const [values, setValues] = useState({
    from: today,
    to: today,
    department: "",
  });
  const [filter, setFilter] = useState(values),
    [data, setData] = useState<Obj>(),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let mounted = true;
    setError("");
    setData(undefined);
    const params = new URLSearchParams(
      Object.entries(filter).filter(([, v]) => Boolean(v)),
    );
    void api("hotel-overview?" + params)
      .then((r) => {
        if (!r) throw Error("Oturumunuzu tekrar açın.");
        if (mounted) setData(r);
      })
      .catch((e: Error) => {
        if (mounted) setError(e.message);
      });
    return () => {
      mounted = false;
    };
  }, [filter, attempt, c.now]);
  function submit(e: FormEvent) {
    e.preventDefault();
    setFilter({ ...values });
  }
  const metrics = data?.metrics;
  const utilization = metrics?.capacity
    ? Math.min(100, (100 * metrics.confirmed) / metrics.capacity)
    : 0;
  const sites = c.other.filter(
    (m: Obj) =>
      m.slug !== c.site.slug && ["hr", "lead", "admin"].includes(m.role),
  );
  return (
    <>
      <Panel
        title="Operasyon genel bakışı"
        extra={
          <span className="hotel-identity">
            <Building2 size={16} />
            {data?.site.company ?? c.site.name}
          </span>
        }
      >
        <form className="hotel-filters" onSubmit={submit}>
          <label>
            Tesis
            <select
              value=""
              onChange={(e) => {
                const m = sites.find(
                  (x: Obj) => x.slug + "|" + x.role === e.target.value,
                );
                if (m) selectSite(m);
              }}
              aria-label="Gösterilen tesis"
            >
              <option value="">{c.site.name}</option>
              {sites.map((m: Obj) => (
                <option
                  key={m.slug + "|" + m.role}
                  value={m.slug + "|" + m.role}
                >
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Başlangıç
            <input
              type="date"
              required
              value={values.from}
              onChange={(e) => setValues({ ...values, from: e.target.value })}
            />
          </label>
          <label>
            Bitiş
            <input
              type="date"
              required
              min={values.from}
              value={values.to}
              onChange={(e) => setValues({ ...values, to: e.target.value })}
            />
          </label>
          <label>
            Departman
            <select
              value={values.department}
              onChange={(e) =>
                setValues({ ...values, department: e.target.value })
              }
            >
              <option value="">
                {c.user.role === "lead"
                  ? "Yetkili departmanım"
                  : "Tüm departmanlar"}
              </option>
              {c.depts.map((d: Obj) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <button>Uygula</button>
        </form>
        {error && (
          <div role="alert">
            {error}{" "}
            <button
              className="quiet"
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
            >
              Yeniden dene
            </button>
          </div>
        )}
        {!data && !error && <p role="status">Tesis verileri yükleniyor…</p>}
        {metrics && (
          <div className="hotel-capacity">
            <UsersRound size={20} />
            <div>
              <strong>
                {metrics.confirmed} / {metrics.capacity} dolu kontenjan
              </strong>
              <p>
                {Math.max(0, metrics.capacity - metrics.confirmed)} açık yer
              </p>
            </div>
            <progress
              aria-label="Kontenjan doluluk oranı"
              max={100}
              value={utilization}
            />
          </div>
        )}
        {metrics && (
          <div className="hotel-figures">
            {figures
              .filter(([key]) => key in metrics)
              .map(([key, title, tab]) => {
                const value =
                  key === "plannedCost"
                    ? money(metrics[key])
                    : metrics[key] + (key === "approvedOvertime" ? " dk" : "");
                return tabs.includes(tab) ? (
                  <button
                    className="hotel-metric"
                    key={key}
                    type="button"
                    onClick={() => navigate(tab)}
                  >
                    <span>{title}</span>
                    <strong>{value}</strong>
                    <ArrowUpRight size={15} />
                  </button>
                ) : (
                  <div className="hotel-metric" key={key}>
                    <span>{title}</span>
                    <strong>{value}</strong>
                  </div>
                );
              })}
          </div>
        )}
        {metrics?.pendingReviews > 0 && (
          <p className="hotel-alert">
            <CircleAlert size={16} /> Açık incelemeleri bordro öncesi
            sonuçlandırın.
          </p>
        )}
        <details className="hotel-source">
          <summary>Bu sayılar nasıl hesaplanıyor?</summary>
          <p>
            Tarih aralığı tesisin saat diliminde, başlangıç ve bitiş günleri
            dahil hesaplanır. Gece vardiyaları iki günle kesişebilir. Dolu
            yerler aktif atamalardır; açık yerler yayınlanmış kontenjan eksi
            atama sayısıdır. Giriş ve gelmedi değerleri puantaj ve vardiya
            durumundan gelir. Fazla mesai yalnız onaylanmış puantajı, varsa
            temel ücret tahmini ise yayınlanan vardiyaları içerir; tahmin bordro
            değildir.
          </p>
        </details>
      </Panel>
      {data && (
        <Panel title="Departman dağılımı">
          {!data.departments.length ? (
            <Empty />
          ) : (
            <div
              className="hotel-table"
              role="region"
              aria-label="Departman dağılımı tablosu"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Departman</th>
                    <th scope="col">Kontenjan</th>
                    <th scope="col">Dolu</th>
                    <th scope="col">Açık</th>
                    <th scope="col">Yayın onayı</th>
                  </tr>
                </thead>
                <tbody>
                  {data.departments.map((r: Obj) => (
                    <tr key={r.id}>
                      <th scope="row">
                        <button
                          className="quiet"
                          onClick={() => {
                            const v = { ...values, department: r.id };
                            setValues(v);
                            setFilter(v);
                          }}
                        >
                          {r.label}
                        </button>
                      </th>
                      <td>{r.capacity}</td>
                      <td>{r.confirmed}</td>
                      <td>{Math.max(0, r.capacity - r.confirmed)}</td>
                      <td>{r.pending}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
    </>
  );
}
