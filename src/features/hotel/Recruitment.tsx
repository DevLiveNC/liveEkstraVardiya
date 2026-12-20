import { useMemo, useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ClipboardList,
  Clock3,
  FilePlus2,
  ListFilter,
  MapPin,
  Plus,
  Search,
  UsersRound,
} from "lucide-react";
import { at, Badge, Empty, money, type Obj } from "../../controls";
import "./recruitment.css";

type RecruitmentProps = {
  c: Obj;
  canPublish: boolean;
  offline: boolean;
  navigate: (page: string) => void;
  open: (action: string, row: Obj, title: string) => void;
};

type Status = "all" | "draft" | "pending" | "open" | "closed";
const filters: { key: Status; label: string }[] = [
  { key: "all", label: "Tümü" },
  { key: "draft", label: "Taslak" },
  { key: "pending", label: "Onayda" },
  { key: "open", label: "Başvuruya açık" },
  { key: "closed", label: "Kapalı" },
];
function roster(rows: Obj[], now: number) {
  const shifts = new Map<string, Obj[]>();
  const applicationCounts = new Map<string, number>();
  for (const r of rows) {
    if (r.kind === "shift" && r.parent) {
      const current = shifts.get(r.parent) ?? [];
      current.push(r);
      shifts.set(r.parent, current);
    }
    if (r.kind === "application" && r.parent) {
      applicationCounts.set(
        r.parent,
        (applicationCounts.get(r.parent) ?? 0) + 1,
      );
    }
  }
  return rows
    .filter((r) => r.kind === "request")
    .map((row) => {
      const children = [...(shifts.get(row.id) ?? [])].sort(
        (a, b) => a.data.start - b.data.start,
      );
      const open = children.filter(
        (r) => r.state === "published" && r.data.deadline > now,
      );
      const status: Exclude<Status, "all"> =
        row.state === "draft" || row.state === "pending"
          ? row.state
          : open.length
            ? "open"
            : "closed";
      return {
        row,
        children,
        open,
        status,
        capacity: children.reduce((n, r) => n + (r.data.capacity ?? 0), 0),
        applications: children.reduce(
          (n, r) => n + (applicationCounts.get(r.id) ?? 0),
          0,
        ),
        first: children[0],
      };
    })
    .sort((a, b) => (b.row.created ?? 0) - (a.row.created ?? 0));
}

export function RecruitmentBrief({
  c,
  navigate,
}: Pick<RecruitmentProps, "c" | "navigate">) {
  const entries = useMemo(() => roster(c.rows, c.now), [c.rows, c.now]);
  const counts = [
    {
      label: "Başvuruya açık ilan",
      value: entries.reduce((n, r) => n + r.open.length, 0),
      icon: BriefcaseBusiness,
    },
    {
      label: "Yayın bekleyen talep",
      value: entries.filter(
        (r) => r.status === "draft" || r.status === "pending",
      ).length,
      icon: ClipboardList,
    },
    {
      label:
        c.user.role === "hr"
          ? "İncelenecek başvuru"
          : "İlanlardaki toplam kontenjan",
      value:
        c.user.role === "hr"
          ? c.rows.filter(
              (r: Obj) => r.kind === "application" && r.state === "pending",
            ).length
          : entries.reduce(
              (n, r) =>
                n +
                r.open.reduce(
                  (count, shift) => count + (shift.data.capacity ?? 0),
                  0,
                ),
              0,
            ),
      icon: UsersRound,
    },
  ];
  return (
    <section className="recruit-brief" aria-labelledby="recruit-brief-title">
      <div className="recruit-brief-intro">
        <p className="recruit-kicker">
          <span /> Personel yönetimi
        </p>
        <h2 id="recruit-brief-title">İşe alım, tek bakışta</h2>
        <p>
          {c.user.role === "hr"
            ? "Bu tesisteki ilanları, yayın sırasını ve yeni başvuruları takip edin."
            : "Departmanınızın ilanlarını ve yayın sırasındaki taleplerini takip edin."}
        </p>
        <button
          type="button"
          className="quiet"
          onClick={() => navigate("operations")}
        >
          İlanları yönet <ArrowRight />
        </button>
      </div>
      <dl className="recruit-brief-metrics">
        {counts.map(({ label, value, icon: Icon }) => (
          <div key={label}>
            <dt>
              <Icon aria-hidden="true" />
              {label}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Recruitment({
  c,
  canPublish,
  offline,
  navigate,
  open,
}: RecruitmentProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Status>("all");
  const entries = useMemo(() => roster(c.rows, c.now), [c.rows, c.now]);
  const matched = entries.filter(({ row, children, status }) => {
    const unit = c.depts.find((d: Obj) => d.id === row.dept)?.label;
    return (
      (filter === "all" || status === filter) &&
      [row.data.venue, unit, ...children.map((r) => r.data.title)]
        .join(" ")
        .toLocaleLowerCase("tr")
        .includes(query.trim().toLocaleLowerCase("tr"))
    );
  });
  return (
    <section className="recruit-list" aria-labelledby="recruit-list-title">
      <div className="recruit-list-intro">
        <div>
          <p className="recruit-kicker">
            <span /> Tesis işe alım masası
          </p>
          <h2 id="recruit-list-title">Personel ilanları</h2>
          <p>İhtiyacı yazın, önizlemeyi kontrol edin, ilanı adaylara açın.</p>
        </div>
        <button
          type="button"
          disabled={offline}
          onClick={() => open("request", {}, "Yeni personel ilanı")}
        >
          <Plus aria-hidden="true" /> Yeni ilan
        </button>
      </div>
      <ol className="recruit-path" aria-label="İlan yayın adımları">
        <li>
          <span>01</span> Vardiyayı planla
        </li>
        <li>
          <span>02</span> Pozisyonları ve koşulları yaz
        </li>
        <li>
          <span>03</span>{" "}
          {canPublish ? "Kontrol et ve yayınla" : "Kontrol et ve gönder"}
        </li>
      </ol>
      <div className="recruit-toolbar">
        <label>
          <Search aria-hidden="true" /> İlan ara
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pozisyon, alan veya departman"
          />
        </label>
        <label>
          <ListFilter aria-hidden="true" /> Durum
          <select
            aria-label="İlan durumu"
            value={filter}
            onChange={(e) => setFilter(e.target.value as Status)}
          >
            {filters.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="recruit-count" role="status">
        {matched.length} talep gösteriliyor
      </p>
      {!matched.length && (
        <div className="recruit-empty">
          <FilePlus2 aria-hidden="true" />
          <Empty>
            {entries.length
              ? "Bu aramaya uygun ilan yok."
              : "Henüz bir personel talebi açılmadı."}
          </Empty>
          {entries.length ? (
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Filtreleri temizle
            </button>
          ) : (
            !offline && (
              <button
                type="button"
                className="quiet"
                onClick={() => open("request", {}, "Yeni personel ilanı")}
              >
                İlk ilanı oluştur
              </button>
            )
          )}
        </div>
      )}
      <ul className="recruit-entries">
        {matched.map(
          ({
            row,
            first,
            children,
            open: openShifts,
            status,
            capacity,
            applications,
          }) => {
            const label = c.depts.find((d: Obj) => d.id === row.dept)?.label;
            const title = first?.data.title ?? row.data.venue;
            return (
              <li key={row.id} className="recruit-record">
                <div className="recruit-record-main">
                  <span className="recruit-icon">
                    <BriefcaseBusiness aria-hidden="true" />
                  </span>
                  <div>
                    <h3>
                      {title}
                      {children.length > 1 && (
                        <small> +{children.length - 1} pozisyon</small>
                      )}
                    </h3>
                    <p>
                      <MapPin aria-hidden="true" />{" "}
                      {[row.data.venue, label].filter(Boolean).join(" · ")}
                    </p>
                    <div className="recruit-facts">
                      {first && (
                        <span>
                          <CalendarDays aria-hidden="true" />{" "}
                          {at(first.data.start)}
                        </span>
                      )}
                      <span>
                        <UsersRound aria-hidden="true" /> {capacity} kontenjan
                      </span>
                      {applications > 0 && <span>{applications} başvuru</span>}
                    </div>
                  </div>
                  {status === "pending" ? (
                    <span className="recruit-state is-pending">Onayda</span>
                  ) : status === "open" ? (
                    <span className="recruit-state is-open">
                      <Check aria-hidden="true" /> Başvuruya açık
                    </span>
                  ) : status === "closed" ? (
                    <span className="recruit-state">Başvuru kapalı</span>
                  ) : (
                    <Badge state="draft" />
                  )}
                </div>
                <div className="recruit-row-actions">
                  {status === "draft" && !canPublish && (
                    <button
                      type="button"
                      disabled={offline}
                      onClick={() => open("submit", row, "Onaya gönder")}
                    >
                      Onaya gönder <ArrowRight aria-hidden="true" />
                    </button>
                  )}
                  {canPublish &&
                    (status === "draft" || status === "pending") && (
                      <button
                        type="button"
                        disabled={offline}
                        onClick={() => open("publish", row, "Yayın önizlemesi")}
                      >
                        Yayınla <ArrowRight aria-hidden="true" />
                      </button>
                    )}
                  <button
                    type="button"
                    className="quiet"
                    disabled={offline}
                    onClick={() =>
                      open("repeatRequest", row, "Şablondan tekrar oluştur")
                    }
                  >
                    Şablondan çoğalt
                  </button>
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => navigate("shifts")}
                  >
                    Vardiyalara git
                  </button>
                </div>
                {canPublish && openShifts.length > 0 && (
                  <details className="recruit-links">
                    <summary>
                      Aday ilan bağlantıları ({openShifts.length})
                    </summary>
                    <ul>
                      {openShifts.map((shift) => (
                        <li key={shift.id}>
                          <span>
                            {shift.data.title}{" "}
                            <small>
                              <Clock3 aria-hidden="true" /> Son başvuru:{" "}
                              {at(shift.data.deadline)}
                            </small>
                          </span>
                          <input
                            type="url"
                            aria-label={
                              shift.data.title + " aday ilan bağlantısı"
                            }
                            value={
                              location.origin +
                              "/ilan/" +
                              c.site.slug +
                              "/" +
                              shift.id
                            }
                            readOnly
                            onFocus={(event) => event.target.select()}
                          />
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            );
          },
        )}
      </ul>
    </section>
  );
}

export function PublicationSummary({
  preview,
  title,
  approval,
}: {
  preview: Obj;
  title: string;
  approval: boolean;
}) {
  return (
    <section className="recruit-review">
      <p className="recruit-kicker">
        <span /> Son kontrol
      </p>
      <h3>{title}</h3>
      <p>
        {approval
          ? "İlan ancak İK onayından sonra adaylara açılır."
          : "Onayladığınızda başvuru süresi açık olan pozisyonlar aday ilanlarında görünür."}
      </p>
      <dl className="recruit-review-totals">
        <div>
          <dt>Temel ücret tahmini</dt>
          <dd>{money(preview.forecast)}</dd>
        </div>
        <div>
          <dt>Talep bütçesi</dt>
          <dd>{money(preview.budget)}</dd>
        </div>
      </dl>
      <ul className="recruit-review-positions">
        {preview.positions.map((p: Obj) => (
          <li key={p.id}>
            <strong>
              {p.title} · {p.capacity} yer
            </strong>
            <small>
              {at(p.start)} — {at(p.end)} · Son başvuru: {at(p.deadline)}
            </small>
          </li>
        ))}
      </ul>
      {!preview.ready && (
        <p className="recruit-blocked" role="alert">
          {preview.issue ?? "Bütçeyi veya başvuru süresini kontrol edin."}
        </p>
      )}
    </section>
  );
}
