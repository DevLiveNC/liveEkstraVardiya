import { useEffect, useState, type FormEvent } from "react";
import { Bookmark, ArrowRight } from "lucide-react";
import {
  api,
  at,
  Badge,
  Empty,
  money,
  ShiftInfo,
  when,
  type Obj,
} from "../../controls";
import { Line, Panel } from "../../ui/Panel";

const keys = [
  "q",
  "dept",
  "day",
  "min",
  "span",
  "time",
  "shuttle",
  "favorite",
  "sort",
  "mode",
  "meal",
  "experience",
] as const;
function readFilters() {
  const raw = new URLSearchParams(location.search);
  return Object.fromEntries(keys.map((k) => [k, raw.get(k) ?? ""]));
}
export function WorkerJobs({
  listing,
  site,
  depts,
  apply,
}: {
  listing?: string;
  site: string;
  depts: Obj[];
  apply: (row: Obj) => void;
}) {
  const [form, setForm] = useState(readFilters),
    [filters, setFilters] = useState(readFilters);
  const [rows, setRows] = useState<Obj[]>(),
    [cursor, setCursor] = useState<string | null>(null),
    [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState<string>(),
    [rev, setRev] = useState(0);
  useEffect(() => {
    const onPop = () => {
      const f = readFilters();
      setForm(f);
      setFilters(f);
      setCursor(null);
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    let active = true;
    const args = new URLSearchParams({ limit: "10" });
    if (listing) args.set("listing", listing);
    else {
      for (const k of keys)
        if (filters[k])
          args.set(
            k,
            k === "min"
              ? String(Math.round(Number(filters[k]) * 100))
              : filters[k],
          );
      if (cursor) args.set("after", cursor);
    }
    setRows(undefined);
    setError("");
    setNext(null);
    void api("worker-jobs?" + args)
      .then((r) => {
        if (!active) return;
        if (!r || !Array.isArray(r.shifts))
          throw Error("Oturumunuzu tekrar açın.");
        setRows(r.shifts);
        setNext(r.next);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [listing, site, filters, cursor, rev]);
  function change(k: string, v: string) {
    setForm((p) => ({ ...p, [k]: v }));
  }
  function filter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const query = new URLSearchParams();
    for (const k of keys) if (form[k]) query.set(k, form[k]);
    history.replaceState(
      null,
      "",
      location.pathname + (query.size ? "?" + query : ""),
    );
    setFilters(form);
    setCursor(null);
    setRev((n) => n + 1);
  }
  async function toggle(r: Obj) {
    if (busy) return;
    setBusy(r.id);
    setError("");
    setStatus("");
    try {
      const result = await api("act", {
        action: "favoriteShift",
        shift: r.id,
        save: !r.favorite,
      });
      if (typeof result?.favorite !== "boolean")
        throw Error("Kaydetme doğrulanmadı.");
      setRows((prev) =>
        prev?.flatMap((x) =>
          x.id === r.id
            ? filters.favorite && !result.favorite && !listing
              ? []
              : [{ ...x, favorite: result.favorite }]
            : [x],
        ),
      );
      setStatus(
        result.favorite
          ? "İlan kaydedildi."
          : "İlan kaydedilenlerden çıkarıldı.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaydetme tamamlanamadı.");
    } finally {
      setBusy(undefined);
    }
  }
  async function share(r: Obj) {
    setStatus("");
    const url = new URL(
      "/ilan/" + encodeURIComponent(site) + "/" + r.id,
      location.origin,
    ).href;
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Pilot ilan bağlantısı kopyalandı.");
    } catch {
      setStatus(url);
    }
  }
  const controls = (r: Obj, detail = false) => (
    <>
      {!listing && (
        <a className="job-link" href={"/app/ilanlar/" + r.id}>
          Detay <ArrowRight />
        </a>
      )}
      <button
        className="quiet"
        aria-pressed={r.favorite}
        disabled={!!busy}
        onClick={() => void toggle(r)}
      >
        <Bookmark />
        {r.favorite ? "Kaydı kaldır" : "Kaydet"}
      </button>
      {r.application ? (
        <Badge state={r.application} />
      ) : r.state === "published" ? (
        <button onClick={() => apply(r)}>Başvur</button>
      ) : (
        <Badge state={r.state} />
      )}
      {detail && (
        <button className="quiet" onClick={() => void share(r)}>
          Bağlantıyı paylaş
        </button>
      )}
    </>
  );
  return (
    <>
      {listing ? (
        <p>
          <a className="job-link" href="/app/ilanlar">
            ‹ İlanlara dön
          </a>
        </p>
      ) : (
        <form className="worker-job-filter" onSubmit={filter}>
          <label>
            Görev veya alan
            <input
              value={form.q}
              maxLength={80}
              onChange={(e) => change("q", e.target.value)}
            />
          </label>
          <label>
            Departman
            <select
              value={form.dept}
              onChange={(e) => change("dept", e.target.value)}
            >
              <option value="">Tümü</option>
              {depts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tarih
            <input
              type="date"
              value={form.day}
              onChange={(e) => change("day", e.target.value)}
            />
          </label>
          <label>
            En az ilan ücreti (₺)
            <input
              type="number"
              min="0"
              max="1000000"
              step="0.01"
              value={form.min}
              onChange={(e) => change("min", e.target.value)}
            />
          </label>
          <label>
            Vardiya süresi
            <select
              value={form.span}
              onChange={(e) => change("span", e.target.value)}
            >
              <option value="">Tümü</option>
              <option value="short">6 saatin altında</option>
              <option value="long">6 saat ve üzeri</option>
            </select>
          </label>
          <label>
            Başlangıç zamanı
            <select
              value={form.time}
              onChange={(e) => change("time", e.target.value)}
            >
              <option value="">Tümü</option>
              <option value="day">Gündüz</option>
              <option value="night">Gece</option>
            </select>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!form.shuttle}
              onChange={(e) => change("shuttle", e.target.checked ? "1" : "")}
            />
            Servis bilgisi olanlar
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!form.favorite}
              onChange={(e) => change("favorite", e.target.checked ? "1" : "")}
            />
            Kaydettiklerim
          </label>
          <label>
            Sırala
            <select
              value={form.sort}
              onChange={(e) => change("sort", e.target.value)}
            >
              <option value="">En yakın</option>
              <option value="newest">En yeni</option>
              <option value="rate">İlan ücreti yüksek</option>
            </select>
          </label>
          <label>
            Ücret türü
            <select
              value={form.mode}
              onChange={(e) => change("mode", e.target.value)}
            >
              <option value="">Tümü</option>
              <option value="shift">Vardiya başı</option>
              <option value="hour">Saatlik</option>
            </select>
          </label>
          <label>
            Deneyim
            <select
              value={form.experience}
              onChange={(e) => change("experience", e.target.value)}
            >
              <option value="">Tümü</option>
              <option value="entry">İlk vardiyaya açık</option>
              <option value="experienced">Deneyim isteniyor</option>
            </select>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!form.meal}
              onChange={(e) => change("meal", e.target.checked ? "1" : "")}
            />
            Yemek sağlananlar
          </label>
          <button>İlanları filtrele</button>
        </form>
      )}
      {status && (
        <p role="status" className="job-status">
          {status}
        </p>
      )}
      {error && (
        <div role="alert">
          {error}{" "}
          <button className="quiet" onClick={() => setRev((n) => n + 1)}>
            Yeniden dene
          </button>
        </div>
      )}
      {listing && rows?.[0] ? (
        <Panel title="Vardiya ayrıntısı">
          <p>
            Kontenjan: {rows[0].filled} / {rows[0].data.capacity}
          </p>
          <ShiftInfo d={rows[0].data} />
          <div className="controls">{controls(rows[0], true)}</div>
        </Panel>
      ) : (
        <Panel title={listing ? "İlan ayrıntısı" : "Sonuçlar"}>
          {!rows && !error && <p role="status">İlanlar yükleniyor…</p>}
          {rows?.length === 0 &&
            (listing ? (
              <p>İlan bulunamadı veya başvuru süresi kapandı.</p>
            ) : (
              <Empty />
            ))}
          {rows?.map((r) => (
            <Line
              key={r.id}
              name={r.data.title}
              info={
                when(r.data) +
                " · " +
                r.data.venue +
                " · " +
                money(r.data.rate) +
                (r.data.mode === "hour" ? " / saat" : " / vardiya") +
                " · Son başvuru " +
                at(r.data.deadline)
              }
            >
              {controls(r)}
            </Line>
          ))}
        </Panel>
      )}
      {cursor && (
        <button className="quiet" onClick={() => setCursor(null)}>
          İlk sayfa
        </button>
      )}
      {next && <button onClick={() => setCursor(next)}>Sonraki ilanlar</button>}
    </>
  );
}
