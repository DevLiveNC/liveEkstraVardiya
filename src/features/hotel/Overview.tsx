import { useState, useEffect, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ClipboardCheck,
  UsersRound,
} from "lucide-react";
import { api, at, dt, Empty, money, type Obj } from "../../controls";
import { roles } from "../../tr";
import { Panel } from "../../ui/Panel";
import {
  drilldown,
  hotelQueue,
  staffingCoverage,
  type HotelScope,
} from "./workspace";
import "./workspace.css";

const overviewMetrics = [
  ["shifts", "Planlanan vardiya", "shifts", CalendarDays],
  ["operations", "Personel talebi", "operations", ClipboardCheck],
  ["attended", "Giriş yapan çalışan", "attendance", UsersRound],
  ["onsite", "Şu an tesisteki çalışan", "attendance", UsersRound],
  ["absent", "Devamsız atama", "attendance", Clock3],
  ["approvedOvertime", "Onaylı fazla mesai", "reports", Clock3],
] as const;

export function HotelOverview({
  c,
  navigate,
  tabs,
  selectSite,
  offline,
}: {
  c: Obj;
  navigate: (p: string, context?: { date?: string; unit?: string }) => void;
  tabs: string[];
  selectSite: (x: Obj) => void;
  offline: boolean;
}) {
  const today = at(c.now, "yyyy-MM-dd");
  const [values, setValues] = useState<HotelScope>({
    from: today,
    to: today,
    department: "",
  });
  const [filter, setFilter] = useState(values);
  const [data, setData] = useState<Obj>();
  const [dataKey, setDataKey] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(true);
  const key = JSON.stringify(filter);
  useEffect(() => {
    let mounted = true;
    if (offline) {
      setRefreshing(false);
      return;
    }
    setError("");
    setRefreshing(true);
    const params = new URLSearchParams(
      Object.entries(filter).filter(([, v]) => Boolean(v)),
    );
    void api("hotel-overview?" + params)
      .then((r) => {
        if (!r) throw Error("Oturumunuzu tekrar açın.");
        if (mounted) {
          setData(r);
          setDataKey(key);
          setRefreshing(false);
        }
      })
      .catch((e: Error) => {
        if (mounted) {
          setError(e.message);
          setRefreshing(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [filter, key, attempt, c.now, offline]);

  function submit(e: FormEvent) {
    e.preventDefault();
    setFilter({ ...values });
  }
  function preset(days: number) {
    const next = {
      ...values,
      from: today,
      to: at(
        dt(c.now)
          .plus({ days: days - 1 })
          .toMillis(),
        "yyyy-MM-dd",
      ),
    };
    setValues(next);
    setFilter(next);
  }
  const current = dataKey === key ? data : undefined;
  const metrics = current?.metrics;
  const coverage = metrics
    ? staffingCoverage(metrics.capacity, metrics.confirmed)
    : null;
  const tasks = metrics ? hotelQueue(metrics, tabs) : [];
  const taskTotal = tasks.reduce((sum, task) => sum + task.value, 0);
  const sites = c.other.filter(
    (m: Obj) =>
      m.slug !== c.site.slug && ["hr", "lead", "admin"].includes(m.role),
  );
  const open = (page: string) => {
    // Only enabled routes are linked; no request is submitted from these summaries.
    if (tabs.includes(page))
      navigate(
        page,
        ["shifts", "applications", "attendance"].includes(page)
          ? drilldown(filter)
          : undefined,
      );
  };

  return (
    <section
      className="hotel-workspace"
      aria-label="Otel operasyon genel bakışı"
    >
      <section className="hotel-scope">
        <div className="hotel-scope-header">
          <div className="hotel-scope-title">
            <Building2 size={22} aria-hidden="true" />
            <div>
              <p className="hotel-eyebrow">
                {roles[c.user.role]} · Tesis kapsamı
              </p>
              <h2>Operasyon genel bakışı</h2>
              <p>
                {c.site.name}
                {current?.site.company ? " · " + current.site.company : ""}
              </p>
            </div>
          </div>
          <div className="hotel-presets" aria-label="Hızlı tarih seçimi">
            <button
              type="button"
              className="quiet"
              disabled={offline}
              aria-pressed={filter.from === today && filter.to === today}
              onClick={() => preset(1)}
            >
              Bugün
            </button>
            <button
              type="button"
              className="quiet"
              disabled={offline}
              aria-pressed={
                filter.from === today &&
                filter.to ===
                  at(dt(c.now).plus({ days: 6 }).toMillis(), "yyyy-MM-dd")
              }
              onClick={() => preset(7)}
            >
              7 gün
            </button>
          </div>
        </div>
        <form
          className="hotel-filters hotel-workspace-filters"
          onSubmit={submit}
        >
          <label>
            Tesis
            <select
              value=""
              disabled={offline || !sites.length}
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
                  {m.name} · {roles[m.role]}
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
          <button type="submit" disabled={offline}>
            Uygula
          </button>
        </form>
        <div className="hotel-scope-status" role="status">
          {offline
            ? "Bağlantı yok · yalnız son yüklenen kapsam gösteriliyor."
            : refreshing
              ? "Tesis verileri güncelleniyor…"
              : error
                ? "Tesis verileri güncellenemedi."
                : "Tesis verileri · seçili tarih aralığı"}
        </div>
        {error && (
          <div role="alert">
            {error}{" "}
            <button
              className="quiet"
              type="button"
              disabled={offline}
              onClick={() => setAttempt((n) => n + 1)}
            >
              Yeniden dene
            </button>
          </div>
        )}
      </section>

      {current && metrics && coverage ? (
        <>
          <div className="hotel-control-grid">
            <section className="hotel-coverage">
              <div className="hotel-block-heading">
                <div>
                  <p className="hotel-eyebrow">Personel planı</p>
                  <h2>Kontenjan doluluk oranı</h2>
                </div>
                <span className="hotel-range">
                  {current.from === current.to
                    ? current.from
                    : current.from + " – " + current.to}
                </span>
              </div>
              <div className="hotel-coverage-visual">
                <div className="hotel-coverage-value">
                  <strong>
                    {coverage.percent === null ? "—" : "%" + coverage.percent}
                  </strong>
                  <span>
                    {coverage.confirmed} / {coverage.capacity} dolu kontenjan
                  </span>
                </div>
                <div className="hotel-coverage-track">
                  <progress
                    max={Math.max(1, coverage.capacity)}
                    value={Math.min(coverage.confirmed, coverage.capacity)}
                    aria-label="Kontenjan doluluk oranı"
                  />
                  <div className="hotel-coverage-labels">
                    <span>
                      Atanan <b>{coverage.confirmed}</b>
                    </span>
                    <span>
                      Açık yer <b>{coverage.open}</b>
                    </span>
                  </div>
                </div>
              </div>
              <div className="hotel-coverage-footer">
                <p>
                  {coverage.capacity === 0
                    ? "Seçili aralıkta yayımlanmış vardiya kontenjanı yok."
                    : "Teyitli atamalar ve yayımlanmış vardiyaların kapasitesi."}
                </p>
                {tabs.includes("shifts") && (
                  <button
                    className="quiet"
                    onClick={() => open("shifts")}
                    type="button"
                  >
                    Vardiyalara git <ArrowRight aria-hidden="true" />
                  </button>
                )}
              </div>
            </section>
            <section className="hotel-priority" aria-label="Öncelikli işlemler">
              <div className="hotel-block-heading">
                <div>
                  <p className="hotel-eyebrow">İşlem merkezi</p>
                  <h2>Öncelikli işlemler</h2>
                </div>
                <span className="hotel-count-pill">{taskTotal} kayıt</span>
              </div>
              {tasks.length ? (
                <ul>
                  {tasks.map((task) => (
                    <li key={task.key}>
                      <button type="button" onClick={() => open(task.page)}>
                        <span
                          className={
                            "hotel-task-count " +
                            (task.value && task.tone === "attention"
                              ? "attention"
                              : "")
                          }
                        >
                          {task.value}
                        </span>
                        <span>
                          <strong>{task.title}</strong>
                          <small>{task.explanation}</small>
                        </span>
                        <ArrowUpRight aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="hotel-no-actions">
                  <CheckCircle2 aria-hidden="true" />
                  <p>Bu rol için operasyon işlemleri atanmadı.</p>
                  {tabs.includes("settings") && (
                    <button className="quiet" onClick={() => open("settings")}>
                      Tesis ve ekibi aç
                    </button>
                  )}
                </div>
              )}
              <small>
                Sayılar seçili tarih ve departman içindir. Vardiya, başvuru ve
                puantaj ekranları departmanı ve tek günü taşır; diğer
                bağlantılar ilgili bölümün tamamını açar.
              </small>
            </section>
          </div>
          <section
            className="hotel-numbers"
            aria-label="Operasyon göstergeleri"
          >
            {overviewMetrics
              .filter(([key]) => key in metrics)
              .map(([key, title, page, Icon]) => {
                const value =
                  metrics[key] + (key === "approvedOvertime" ? " dk" : "");
                const body = (
                  <>
                    <span className="hotel-number-label">
                      <Icon aria-hidden="true" />
                      {title}
                    </span>
                    <strong>{value}</strong>
                  </>
                );
                return tabs.includes(page) ? (
                  <button
                    className="hotel-number"
                    key={key}
                    type="button"
                    onClick={() => open(page)}
                  >
                    {body}
                    <ArrowUpRight
                      className="hotel-number-arrow"
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <div className="hotel-number" key={key}>
                    {body}
                  </div>
                );
              })}
            {"plannedCost" in metrics && (
              <div className="hotel-number hotel-cost">
                <span className="hotel-number-label">Tahmini temel ücret</span>
                <strong>{money(metrics.plannedCost)}</strong>
                <small>Kesin bordro tutarı değildir.</small>
              </div>
            )}
          </section>
          <Panel
            title="Departman dağılımı"
            extra={
              <span className="hotel-range">
                {current.departments.length} departman
              </span>
            }
          >
            {!current.departments.length ? (
              <Empty />
            ) : (
              <div
                className="hotel-department-list"
                role="region"
                aria-label="Departman dağılımı tablosu"
                tabIndex={0}
              >
                {current.departments.map((r: Obj) => {
                  const d = staffingCoverage(r.capacity, r.confirmed);
                  return (
                    <div key={r.id} className="hotel-department-row">
                      <button
                        type="button"
                        className="quiet hotel-department-title"
                        disabled={offline}
                        onClick={() => {
                          const next = { ...filter, department: r.id };
                          setValues(next);
                          setFilter(next);
                        }}
                      >
                        {r.label}
                        <ArrowRight aria-hidden="true" />
                      </button>
                      <div className="hotel-department-meter">
                        <progress
                          max={Math.max(1, d.capacity)}
                          value={Math.min(d.confirmed, d.capacity)}
                          aria-label={r.label + " doluluk"}
                        />
                        <small>
                          {d.confirmed} / {d.capacity} atama
                        </small>
                      </div>
                      <span>
                        <b>{d.open}</b>
                        <small>Açık yer</small>
                      </span>
                      <span>
                        <b>{r.pending}</b>
                        <small>Yayın onayı</small>
                      </span>
                    </div>
                  );
                })}
                {filter.department && (
                  <button
                    type="button"
                    className="quiet"
                    disabled={offline}
                    onClick={() => {
                      const next = { ...filter, department: "" };
                      setValues(next);
                      setFilter(next);
                    }}
                  >
                    Departman filtresini temizle
                  </button>
                )}
              </div>
            )}
          </Panel>
          <details className="hotel-source">
            <summary>Bu sayılar nasıl hesaplanıyor?</summary>
            <p>
              Tarih aralığı tesisin saat diliminde iki gün dahil hesaplanır.
              Gece vardiyaları iki günle kesişebilir. Dolu yerler aktif
              atamalardır; açık yerler yayımlanmış kontenjan eksi atama
              sayısıdır. Başvurusu kapatılmış ancak iptal edilmemiş vardiyalar
              personel planında kalır. Giriş ve gelmedi değerleri puantaj ve
              vardiya durumundan gelir. Fazla mesai yalnız onaylanmış puantajı,
              varsa temel ücret tahmini ise yayımlanan vardiyaları içerir. Örnek
              pilot verisi gerçek bordro değildir.
            </p>
          </details>
        </>
      ) : !error && !offline ? (
        <div className="hotel-loading" role="status" aria-busy={refreshing}>
          <span></span>
          <p>Operasyon verileri yükleniyor…</p>
        </div>
      ) : (
        <div className="hotel-loading">
          <Empty>Seçili kapsam için doğrulanmış veri yok.</Empty>
        </div>
      )}
    </section>
  );
}
