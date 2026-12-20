import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CalendarDays, Clock3, MapPin, Search } from "lucide-react";
import { DateTime } from "luxon";
import { api, money } from "../../controls";

const facilities = [
  { id: "kiyi", name: "Kıyı Grand" },
  { id: "tepe", name: "Tepe Suites" },
  { id: "ada", name: "Ada Hotel" },
] as const;
const concorde = [
  { id: "concorde", name: "Concorde Luxury Resort · Bafra" },
] as const;
type FacilityId = (typeof facilities)[number]["id"] | "concorde";
type Shift = {
  id: string;
  data: {
    title: string;
    venue: string;
    start: number;
    end: number;
    deadline: number;
    rate: number;
    mode: "hour" | "shift";
  };
};
type Result = {
  name: string;
  zone: string;
  shifts: Shift[];
  next: string | null;
};
type Bucket =
  | { listing: Result; error?: string; busy?: boolean }
  | { listing?: undefined; error?: string; busy?: boolean };
type SearchTerms = { facility: FacilityId | ""; q: string };

function readTerms(privateConcorde: boolean): SearchTerms {
  const values = new URLSearchParams(location.search);
  const facility = privateConcorde
    ? "concorde"
    : (facilities.find((s) => s.id === values.get("tesis"))?.id ?? "");
  return { facility, q: (values.get("q") ?? "").trim().slice(0, 80) };
}

function getHref(terms: SearchTerms) {
  const params = new URLSearchParams();
  if (terms.facility) params.set("tesis", terms.facility);
  if (terms.q) params.set("q", terms.q);
  return "/ilanlar" + (params.size ? "?" + params : "");
}

export function PortalSearch({
  terms = { facility: "", q: "" },
  privateConcorde = false,
}: {
  terms?: SearchTerms;
  privateConcorde?: boolean;
}) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const facility = privateConcorde
      ? "concorde"
      : (facilities.find((s) => s.id === data.get("tesis"))?.id ?? "");
    const target = getHref({ facility, q: String(data.get("q") ?? "").trim() });
    // Navigating even when the query is unchanged also lets a failed search retry normally.
    location.assign(target);
  }
  return (
    <form
      className="staff-search"
      action="/ilanlar"
      onSubmit={submit}
      role="search"
      aria-label="Vardiya ilanı ara"
    >
      <label className="staff-search-field">
        <span>
          <Search /> Görev veya çalışma alanı
        </span>
        <input
          type="search"
          name="q"
          maxLength={80}
          defaultValue={terms.q}
          placeholder="Örn. servis, mutfak"
        />
      </label>
      <label className="staff-search-field">
        <span>
          <MapPin /> Tesis
        </span>
        <select
          name="tesis"
          defaultValue={privateConcorde ? "concorde" : terms.facility}
        >
          {!privateConcorde && <option value="">Tüm tesisler</option>}
          {(privateConcorde ? concorde : facilities).map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </select>
      </label>
      <button className="staff-primary" type="submit">
        İlan ara <ArrowRight />
      </button>
    </form>
  );
}

async function list(
  id: FacilityId,
  q: string,
  limit: number,
  after?: string,
): Promise<Result> {
  const args = new URLSearchParams({ limit: String(limit) });
  if (q) args.set("q", q);
  if (after) args.set("after", after);
  const data = await api("portal/" + id + "?" + args);
  if (!Array.isArray(data?.shifts) || !data?.site?.zone || !data?.site?.name)
    throw Error("İlanlar doğrulanamadı.");
  return {
    name: data.site.name,
    zone: data.site.zone,
    shifts: data.shifts,
    next: data.next ?? null,
  };
}

function ShiftCard({
  shift,
  facility,
  result,
}: {
  shift: Shift;
  facility: FacilityId;
  result: Result;
}) {
  const d = shift.data;
  const local = (ts: number) =>
    DateTime.fromMillis(ts, { zone: result.zone, locale: "tr" });
  const start = local(d.start);
  const end = local(d.end);
  return (
    <li className="staff-card">
      <div className="staff-card-top">
        <span>{result.name}</span>
        <small>{d.mode === "hour" ? "Saatlik" : "Vardiya başı"}</small>
      </div>
      <h3>{d.title}</h3>
      <p className="staff-shift-fact">
        <MapPin /> {d.venue}
      </p>
      <p className="staff-shift-fact">
        <CalendarDays /> {start.toFormat("d LLL, ccc · HH:mm")} –{" "}
        {end.toFormat(start.hasSame(end, "day") ? "HH:mm" : "d LLL HH:mm")}
      </p>
      <p className="staff-shift-fact">
        <Clock3 />{" "}
        <span>Son başvuru: {local(d.deadline).toFormat("d LLL · HH:mm")}</span>
      </p>
      <div className="staff-card-foot">
        <strong>
          {money(d.rate)}{" "}
          <small>{d.mode === "hour" ? "/ saat" : "/ vardiya"}</small>
        </strong>
        <a href={"/ilan/" + facility + "/" + shift.id}>
          İlanı incele ve giriş yap <ArrowRight />
        </a>
      </div>
    </li>
  );
}

export function PublicListings({
  compact = false,
  privateConcorde = false,
}: {
  compact?: boolean;
  privateConcorde?: boolean;
}) {
  const options = privateConcorde ? concorde : facilities;
  const [terms] = useState(() =>
    compact && !privateConcorde
      ? { facility: "" as const, q: "" }
      : readTerms(privateConcorde),
  );
  const [buckets, setBuckets] = useState<Partial<Record<FacilityId, Bucket>>>(
    {},
  );
  const [revision, retry] = useState(0);
  const chosen = terms.facility;
  const limit = compact ? 3 : 6;
  useEffect(() => {
    let current = true;
    const sites = chosen ? options.filter((s) => s.id === chosen) : options;
    Promise.all(
      sites.map(async ({ id }) => {
        try {
          const listing = await list(id, terms.q, limit);
          return [id, { listing }] as const;
        } catch {
          return [id, { error: "İlanlar yüklenemedi." }] as const;
        }
      }),
    ).then((rows) => {
      if (current) setBuckets(Object.fromEntries(rows));
    });
    return () => {
      current = false;
    };
  }, [chosen, terms.q, limit, revision, options]);
  async function more(id: FacilityId, before: Result) {
    if (!before.next || buckets[id]?.busy) return;
    setBuckets((p) => ({ ...p, [id]: { listing: before, busy: true } }));
    try {
      const newer = await list(id, terms.q, limit, before.next);
      const known = new Set(before.shifts.map((row) => row.id));
      setBuckets((p) => ({
        ...p,
        [id]: {
          listing: {
            ...newer,
            shifts: [
              ...before.shifts,
              ...newer.shifts.filter((row) => !known.has(row.id)),
            ],
          },
        },
      }));
    } catch {
      setBuckets((p) => ({
        ...p,
        [id]: { listing: before, error: "Diğer ilanlar yüklenemedi." },
      }));
    }
  }
  const sites = options.filter((s) => !chosen || s.id === chosen);
  const results = sites
    .flatMap(({ id }) => {
      const result = buckets[id]?.listing;
      return result?.shifts.map((shift) => ({ id, result, shift })) ?? [];
    })
    .sort(
      (a, b) =>
        a.shift.data.start - b.shift.data.start ||
        a.shift.id.localeCompare(b.shift.id),
    );
  const waiting = sites.some(({ id }) => !buckets[id]);
  const failures = sites.filter(
    ({ id }) => buckets[id]?.error && !buckets[id]?.listing,
  );
  const clear = Boolean(terms.q || (!privateConcorde && terms.facility));
  return (
    <section
      className={
        compact ? "staff-listings staff-listings-compact" : "staff-listings"
      }
      aria-labelledby="listings-heading"
    >
      <div className="staff-listings-head">
        <div>
          <small className="staff-kicker">
            {compact ? "VARDİYA PANOSU" : "ADAYLAR İÇİN"}
          </small>
          {compact ? (
            <h2 id="listings-heading">Yaklaşan vardiyalar.</h2>
          ) : (
            <h1 id="listings-heading">Açık vardiya ilanları.</h1>
          )}
          <p>
            {compact
              ? "Yayınlanmış ve başvurusu açık pilot ilanları."
              : "Tesise veya göreve göre ara; ilana tıklayarak ayrıntıları gör ve başvur."}
          </p>
        </div>
        {compact && (
          <a className="staff-text-link" href="/ilanlar">
            Tüm ilanlara git <ArrowRight />
          </a>
        )}
      </div>
      {!compact && (
        <>
          <PortalSearch terms={terms} privateConcorde={privateConcorde} />
          {!privateConcorde && (
            <div
              className="staff-filter-tabs"
              role="navigation"
              aria-label="Tesise göre ilanlar"
            >
              <a
                aria-current={!chosen ? "page" : undefined}
                href={getHref({ ...terms, facility: "" })}
              >
                Tümü
              </a>
              {facilities.map((site) => (
                <a
                  key={site.id}
                  aria-current={chosen === site.id ? "page" : undefined}
                  href={getHref({ ...terms, facility: site.id })}
                >
                  {site.name}
                </a>
              ))}
            </div>
          )}
        </>
      )}
      <div aria-busy={waiting}>
        {waiting && (
          <p className="staff-list-message" role="status">
            İlanlar yükleniyor…
          </p>
        )}
        {failures.length > 0 && (
          <div className="staff-list-message" role="alert">
            <p>
              {failures.map((s) => s.name).join(", ")} için ilanlar yüklenemedi.
            </p>
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setBuckets({});
                retry((n) => n + 1);
              }}
            >
              Yeniden dene
            </button>
          </div>
        )}
        {!waiting && !compact && !!results.length && (
          <p className="staff-result-label" role="status">
            {results.length} ilan gösteriliyor
            {terms.q ? " · “" + terms.q + "”" : ""}
          </p>
        )}
        {!waiting && !results.length && !failures.length && (
          <div className="staff-list-message" role="status">
            <strong>
              {clear
                ? "Aramana uygun ilan bulunamadı."
                : "Şu anda başvurusu açık ilan yok."}
            </strong>
            <p>
              {clear
                ? "Başka bir görev ara veya diğer tesislerdeki ilanları incele."
                : "Yeni ilanlar yayınlandığında burada görünecek."}
            </p>
            {clear && (
              <a className="staff-text-link" href="/ilanlar">
                Filtreleri temizle <ArrowRight />
              </a>
            )}
          </div>
        )}
        {results.length > 0 && (
          <ul className="staff-card-grid">
            {results
              .slice(0, compact ? 3 : undefined)
              .map(({ id, result, shift }) => (
                <ShiftCard
                  key={shift.id}
                  facility={id}
                  result={result}
                  shift={shift}
                />
              ))}
          </ul>
        )}
        {!compact && (
          <div className="staff-more">
            {sites.map(({ id, name }) => {
              const bucket = buckets[id];
              if (!bucket?.listing?.next) return null;
              const initial = bucket.listing;
              return (
                <div key={id}>
                  {bucket.error && <p role="alert">{bucket.error}</p>}
                  <button
                    type="button"
                    className="quiet"
                    disabled={bucket.busy}
                    onClick={() => void more(id, initial)}
                  >
                    {bucket.busy ? "Yükleniyor…" : name + " · Daha fazla ilan"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
