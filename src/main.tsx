import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  Building2,
  Check,
  ChartNoAxesCombined,
  CalendarDays,
  UsersRound,
  Clock3,
  CircleUser,
  Wallet,
  Bell,
  History,
  Settings,
  FileText,
  LayoutGrid,
  QrCode,
  RefreshCw,
  Search,
  ClipboardCheck,
  LogOut,
  Download,
  Menu,
  MapPin,
  Plus,
  X,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import {
  api,
  Badge,
  Logo,
  Art,
  Login,
  PreviewAccess,
  when,
  at,
  dt,
  Empty,
  money,
  useZone,
  type Obj,
} from "./controls";
import { roles, pages } from "./tr";
import { Actions, download } from "./Actions";
import "./style.css";

const tabs: Record<string, string[]> = {
  hr: [
    "home",
    "shifts",
    "applications",
    "pool",
    "attendance",
    "review",
    "reports",
  ],
  lead: ["home", "shifts", "attendance", "review", "reports"],
  prepare: ["payroll", "bank", "reports"],
  approve: ["payroll", "bank", "reports"],
  worker: ["home", "jobs", "mine", "earnings", "profile", "notice"],
  admin: ["settings", "audit"],
  platform: ["settings"],
};
const icons: Obj = {
  home: LayoutGrid,
  shifts: CalendarDays,
  applications: FileText,
  pool: UsersRound,
  attendance: Clock3,
  review: ClipboardCheck,
  reports: ChartNoAxesCombined,
  payroll: Wallet,
  bank: Building2,
  earnings: Wallet,
  jobs: Search,
  mine: CalendarDays,
  profile: CircleUser,
  notice: Bell,
  settings: Settings,
  audit: History,
};
const names: Obj = {
  home: "Bugünün akışı",
  shifts: "Vardiya takvimi",
  jobs: "Açık ilanlar",
  review: "İnceleme kuyruğu",
  bank: "Ödeme mutabakatı",
  payroll: "Bordro dönemleri",
  profile: "Profil ve belgeler",
};
const linkId = location.pathname.split("/")[3];
function Line({
  name,
  info,
  state,
  children,
  tag,
}: {
  name: ReactNode;
  info?: ReactNode;
  state?: string;
  children?: ReactNode;
  tag?: ReactNode;
}) {
  return (
    <div className="line">
      {tag}
      <div className="grow">
        <strong>{name}</strong>
        {info && <small>{info}</small>}
      </div>
      {state && <Badge state={state} />}
      {children && <div className="controls">{children}</div>}
    </div>
  );
}
function Panel({
  title,
  extra,
  children,
}: {
  title: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <header>
        <h2>{title}</h2>
        {extra}
      </header>
      {children}
    </section>
  );
}
function Gate({ c, act, logout }: any) {
  const [qr, setQR] = useState<Obj>(),
    [error, setError] = useState("");
  useEffect(() => {
    async function fetchQR() {
      try {
        const q = await api("kiosk");
        setQR(q);
        setError(q ? "" : "Oturum kapatıldı.");
      } catch {
        setQR(undefined);
        setError("Bağlantı kesildi.");
      }
    }
    void fetchQR();
    const timer = setInterval(fetchQR, 20000);
    return () => clearInterval(timer);
  }, []);
  return (
    <main className="gate">
      <header>
        <Logo />
        <button className="quiet" onClick={logout}>
          Oturumu kapat
        </button>
      </header>
      <h1>{c.site.name}</h1>
      <p>
        {c.site.gate} · {error || "Bağlı"}
      </p>
      {qr && (
        <>
          <img alt="Giriş ve çıkış QR kodu" src={qr.image} />
          <p>Telefonunuzdan QR okut’u açın.</p>
          <small>Kod her 20 saniyede yenilenir.</small>
          <details>
            <summary>Test kodu / istisna</summary>
            <input
              aria-label="Test kodu"
              readOnly
              value={qr.code}
              onFocus={(e) => e.target.select()}
            />
            {c.rows.map((r: Obj) => (
              <Line
                key={r.id}
                name={c.members.find((m: Obj) => m.id === r.worker)?.name}
                info={r.data.title}
              >
                <button onClick={() => act("exception", r, "İstisna aç")}>
                  İstisna aç
                </button>
              </Line>
            ))}
          </details>
        </>
      )}
    </main>
  );
}
function App() {
  const [ctx, setCtx] = useState<Obj | null>(),
    [page, setPage] = useState(""),
    [modal, setModal] = useState<Obj>(),
    [msg, setMsg] = useState(""),
    [error, setError] = useState(""),
    [menu, setMenu] = useState(false);
  const [q, setQ] = useState(""),
    [filter, setFilter] = useState(""),
    [date, setDate] = useState(""),
    [unit, setUnit] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [busy, setBusy] = useState(false);
  const [access, setAccess] = useState<Obj>();
  async function load() {
    try {
      const mode = access?.unlocked ? access : await api("access");
      if (!mode.unlocked) {
        setAccess(mode);
        setCtx(null);
        return;
      }
      if (!access?.unlocked) setAccess(mode);
      if (mode.preview) await api("pulse", {});
      const snapshot = await api("view");
      if (snapshot) {
        useZone(snapshot.site.zone);
        document.documentElement.style.setProperty(
          "--accent",
          snapshot.site.policy.color,
        );
        for (let i = 1; i < Math.ceil(snapshot.total / 250); i++) {
          const next = await api("view?page=" + i);
          if (!next || next.user.id !== snapshot.user.id)
            throw Error("Oturum değişti.");
          snapshot.rows.push(...next.rows);
        }
        setPage(
          (p) =>
            p ||
            (linkId && snapshot.user.role === "worker"
              ? "jobs"
              : (tabs[snapshot.user.role]?.[0] ?? "gate")),
        );
      }
      setCtx(snapshot);
      setError("");
    } catch (e: any) {
      setError(e.message);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (!ctx || modal) return;
    const id = setInterval(() => {
      if (!document.hidden) void load();
    }, 20000);
    return () => clearInterval(id);
  }, [ctx, modal]);
  useEffect(() => {
    if (msg) {
      const timer = setTimeout(() => setMsg(""), 6000);
      return () => clearTimeout(timer);
    }
  }, [msg]);
  async function logout() {
    await api("logout", {});
    location.href = "/";
  }
  function go(next: string) {
    setMsg("");
    setMenu(false);
    setPage(next);
    setQ("");
    setDate("");
    setFilter("");
    setUnit("");
    setSelected([]);
    window.scrollTo(0, 0);
  }
  function act(action: string, row: Obj, title: string, extra?: Obj) {
    setModal({ action, row, title, extra });
  }
  async function run(fn: () => Promise<any>) {
    setBusy(true);
    try {
      await fn();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function success(result: Obj) {
    setModal(undefined);
    setSelected([]);
    setMsg(
      result.results
        ? result.results
            .map((r: Obj) => r.id.slice(0, 5) + " " + (r.error ?? "✓"))
            .join(" · ")
        : "İşlem kaydedildi.",
    );
    await load();
  }
  if (ctx === undefined)
    return (
      <main className="center">
        {error || "Hazırlanıyor…"}
        {error && <button onClick={load}>Yenile</button>}
      </main>
    );
  if (!access?.unlocked) return <PreviewAccess unlocked={load} />;
  if (!ctx) return <Login onLogin={load} preview={access.preview} />;
  const c = ctx,
    u = c.user,
    role = u.role,
    worker = role === "worker",
    hr = role === "hr",
    lead = role === "lead",
    prepare = role === "prepare",
    approve = role === "approve",
    today = at(c.now, "yyyy-MM-dd");
  const all: Obj[] = c.rows;
  const list = (kind: string, parent?: string) =>
    all.filter((r) => r.kind === kind && (!parent || parent === r.parent));
  const get = (id: string) => all.find((r) => r.id === id);
  const member = (id: string) =>
    c.members.find((m: Obj) => m.id === id)?.name ?? "—";
  const department = (id: string) =>
    c.depts.find((d: Obj) => d.id === id)?.label ?? "";
  const shifts = list("shift").sort((a, b) => a.data.start - b.data.start);
  const assignments = list("assignment");
  const active = assignments.filter((r) => r.state === "active");
  const shown = shifts.filter(
    (r) =>
      (page !== "jobs" ||
        (r.state === "published" && r.data.deadline > c.now)) &&
      (!date || at(r.data.start, "yyyy-MM-dd") === date) &&
      (!unit || unit === r.dept) &&
      (!q ||
        [r.data.title, r.data.venue]
          .join(" ")
          .toLocaleLowerCase("tr")
          .includes(q.toLocaleLowerCase("tr"))),
  );
  const offers = list("offer").filter((r) => r.state === "sent");
  const upcoming = active
    .filter(
      (r) =>
        r.data.end + 5400000 >= c.now &&
        !list("event", r.id).some((e) => e.state === "out"),
    )
    .sort((a, b) => a.data.start - b.data.start)[0];
  const action = (
    a: string,
    r: Obj,
    label: string,
    extra?: Obj,
    primary = false,
  ) => (
    <button
      className={primary ? "" : "quiet"}
      onClick={() => act(a, r, label, extra)}
    >
      {label}
    </button>
  );
  const file = (type: string, r: Obj, label: string) => (
    <button className="quiet" onClick={() => run(() => download(type, r.id))}>
      <Download />
      {label}
    </button>
  );
  const dialog = modal && (
    <Actions
      key={modal.action + modal.row?.id}
      ctx={c}
      modal={modal}
      close={() => setModal(undefined)}
      success={success}
      change={act}
    />
  );
  if (role === "gate")
    return (
      <>
        <Gate c={c} act={act} logout={logout} />
        {dialog}
      </>
    );
  function scan(a = upcoming) {
    if (!a) {
      setError("Şu anda QR okutulabilecek teyitli vardiya yok.");
      return;
    }
    const dir = list("event", a.id).some((r) => r.state === "in")
      ? "out"
      : "in";
    act("scan", a, dir === "in" ? "QR ile giriş" : "QR ile çıkış", { dir });
  }
  const tools = (
    <div className="filters">
      <label>
        <Search />
        <input
          aria-label="Görev veya alan"
          placeholder="Görev veya alan ara"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <select
        aria-label="Departman"
        value={unit}
        onChange={(e) => setUnit(e.target.value)}
      >
        <option value="">Tüm bölümler</option>
        {c.depts.map((r: Obj) => (
          <option value={r.id} key={r.id}>
            {r.label}
          </option>
        ))}
      </select>
      <input
        aria-label="Tarih"
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
    </div>
  );
  function shiftLine(r: Obj) {
    const d = r.data,
      n = active.filter((a) => a.parent === r.id).length,
      req = get(r.parent)!;
    return (
      <Line
        key={r.id}
        tag={
          <time>
            <b>{at(d.start, "dd")}</b>
            {at(d.start, "LLL")}
          </time>
        }
        name={d.title}
        info={
          <>
            {when(d)}
            <br />
            {department(r.dept)} · {d.venue} · {money(d.rate)}
            {d.mode === "hour" ? "/sa" : ""}
          </>
        }
        state={worker ? undefined : r.state}
      >
        {!worker && (
          <span className="count">
            {n} / {d.capacity}
            <progress max={d.capacity} value={n} />
          </span>
        )}
        {!worker &&
          r.state === "draft" &&
          action("submit", req, "Onaya gönder")}
        {hr &&
          ["draft", "pending"].includes(r.state) &&
          action("publish", req, "Yayınla", {}, true)}
        {worker &&
          !list("application", r.id).length &&
          action("apply", r, "Başvur", {}, true)}
        {worker && list("application", r.id).length > 0 && (
          <Badge state={list("application", r.id)[0].state} />
        )}
        {action("detail", r, "Detay")}
        {page === "shifts" && hr && ["published", "full"].includes(r.state) && (
          <>
            {action("editShift", r, "Değiştir")}
            {action("closeShift", r, "Kapat")}
            {action("cancelShift", r, "İptal")}
          </>
        )}
      </Line>
    );
  }
  const pending = list("application").filter((a) => a.state === "pending"),
    checks = list("exception")
      .concat(list("dispute"))
      .filter((r) => r.state === "pending"),
    sheets = list("sheet");
  const todayShifts = shifts.filter(
    (r) => at(r.data.start, "yyyy-MM-dd") === today && r.state !== "cancel",
  );
  const todayActive = active.filter((a) =>
    todayShifts.some((r) => r.id === a.parent),
  );
  const total = todayShifts.reduce((n, r) => n + r.data.capacity, 0);
  const headline =
    worker && page === "home"
      ? "Merhaba, " + u.name.split(" ")[0]
      : (names[page] ?? pages[page]);
  const applicant = list("application").filter((a) =>
    ["pending", "reserve", "expired"].includes(a.state),
  );
  const periods = list("period"),
    payments = list("pay"),
    transfers = list("transfer");
  const bank = list("bank")[0];
  const finance = prepare || approve;
  const unread = list("notice");
  const no = (x: Obj[]) => (!x.length ? <Empty /> : null);
  const workOffers = offers.map((o) => (
    <Line
      key={o.id}
      name={o.data.terms.title}
      info={when(o.data.terms) + " · Son teyit " + at(o.data.deadline)}
    >
      {action("respond", o, "Kabul et", { accept: true }, true)}
      {action("respond", o, "Reddet", { accept: false })}
    </Line>
  ));
  function content() {
    switch (page) {
      case "home":
        if (worker)
          return (
            <>
              <section className="story">
                <Art />
                <small>
                  {upcoming
                    ? "SIRADAKİ VARDİYA"
                    : offers.length
                      ? "TEYİT BEKLİYOR"
                      : "AÇIK İLANLAR"}
                </small>
                <h2>
                  {upcoming?.data.title ??
                    offers[0]?.data.terms.title ??
                    "Bir vardiya seçin."}
                </h2>
                {upcoming ? (
                  <>
                    <p>
                      <MapPin />
                      {upcoming.data.venue}
                    </p>
                    <p>
                      <Clock3 />
                      {when(upcoming.data)}
                    </p>
                    <button onClick={() => scan()}>
                      <QrCode />
                      QR okut
                    </button>
                  </>
                ) : (
                  <button onClick={() => go(offers.length ? "mine" : "jobs")}>
                    {offers.length ? "Teklifi incele" : "İlanları gör"}
                    <ArrowRight />
                  </button>
                )}
              </section>
              {offers.length > 0 && (
                <Panel title="Teklifler">{workOffers}</Panel>
              )}
              <Panel
                title="Başvurularım"
                extra={
                  <button className="quiet" onClick={() => go("mine")}>
                    Tümü
                    <ArrowUpRight />
                  </button>
                }
              >
                {no(list("application"))}
                {list("application")
                  .slice(0, 3)
                  .map((a) => (
                    <Line
                      key={a.id}
                      name={get(a.parent)?.data.title}
                      state={a.state}
                    />
                  ))}
              </Panel>
              <Panel title="Son bildirimler">
                {no(unread)}
                {unread.slice(0, 3).map((n) => (
                  <Line key={n.id} name={n.data.message} info={at(n.created)} />
                ))}
              </Panel>
            </>
          );
        return (
          <>
            <section className="overview">
              <div>
                <small>BUGÜN · {todayShifts.length} VARDİYA</small>
                <h2>
                  {todayActive.length} <span>/ {total} kişi</span>
                </h2>
                <p>
                  {total === todayActive.length
                    ? "Açık kontenjan yok."
                    : total -
                      todayActive.length +
                      " kişilik açık kontenjan var."}
                </p>
              </div>
              <div className="timeline">
                <div className="axis">
                  {[0, 6, 12, 18, 24].map((h) => (
                    <small key={h}>{String(h).padStart(2, "0")}</small>
                  ))}
                </div>
                {todayShifts.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="track"
                    title={r.data.title + " · " + when(r.data)}
                  >
                    <i
                      style={{
                        left: (dt(r.data.start).hour / 24) * 100 + "%",
                        width:
                          Math.min(
                            100 - (dt(r.data.start).hour / 24) * 100,
                            (r.data.end - r.data.start) / 864000,
                          ) + "%",
                      }}
                    />
                  </div>
                ))}
                <em
                  style={{
                    left: (dt(c.now).hour * 60 + dt(c.now).minute) / 14.4 + "%",
                  }}
                />
              </div>
            </section>
            <div className="board">
              <Panel
                title="Vardiya planı"
                extra={
                  <button className="quiet" onClick={() => go("shifts")}>
                    Takvim
                    <ArrowUpRight />
                  </button>
                }
              >
                {no(shifts)}
                {shifts
                  .filter((r) => r.state !== "cancel")
                  .slice(0, 5)
                  .map(shiftLine)}
              </Panel>
              <aside>
                <h2>İşlem bekleyenler</h2>
                {[
                  [
                    hr ? "Başvurular" : "Onay bekleyen",
                    hr
                      ? pending.length
                      : sheets.filter((r) => r.state === "waiting").length,
                    hr ? "applications" : "attendance",
                  ],
                  [
                    "Yayın onayı",
                    shifts.filter((s) => s.state === "pending").length,
                    "shifts",
                  ],
                  ["İnceleme", checks.length, "review"],
                  [
                    "Puantaj kontrolü",
                    sheets.filter((s) => s.state === "review").length,
                    "attendance",
                  ],
                ].map(([label, n, p]) => (
                  <button
                    className="task"
                    key={p + String(label)}
                    onClick={() => go(String(p))}
                  >
                    <span>{label}</span>
                    <b>{n}</b>
                    <ArrowRight />
                  </button>
                ))}
                <Art />
              </aside>
            </div>
          </>
        );
      case "jobs":
      case "shifts":
        return (
          <>
            {tools}
            <Panel title={shown.length + " vardiya"}>
              {no(shown)}
              {shown
                .sort(
                  (a, b) => Number(b.id === linkId) - Number(a.id === linkId),
                )
                .map(shiftLine)}
            </Panel>
          </>
        );
      case "applications":
        return (
          <>
            <Panel
              title="Aday değerlendirme"
              extra={
                selected.length > 0 &&
                action(
                  "bulk",
                  {},
                  "Toplu teklif",
                  { ids: selected, decision: "offer" },
                  true,
                )
              }
            >
              {no(applicant)}
              {applicant.map((a) => (
                <Line
                  key={a.id}
                  tag={
                    <input
                      type="checkbox"
                      aria-label={member(a.worker)}
                      checked={selected.includes(a.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, a.id]
                            : selected.filter((i) => i !== a.id),
                        )
                      }
                    />
                  }
                  name={member(a.worker)}
                  info={
                    get(a.parent)?.data.title +
                    " · " +
                    at(get(a.parent)?.data.start)
                  }
                  state={a.state}
                >
                  {action(
                    "decide",
                    a,
                    "Teklif ver",
                    { decision: "offer" },
                    true,
                  )}
                  {action("decide", a, "Yedek", { decision: "reserve" })}
                  {action("decide", a, "Reddet", { decision: "reject" })}
                </Line>
              ))}
            </Panel>
            <Panel title="Teklif geçmişi">
              {no(list("offer"))}
              {list("offer").map((o) => (
                <Line
                  key={o.id}
                  name={member(o.worker)}
                  info={o.data.terms.title + " · " + at(o.data.deadline)}
                  state={o.state}
                />
              ))}
            </Panel>
          </>
        );
      case "profile":
      case "pool":
        return (
          <>
            <Panel
              title={worker ? "Bilgilerim" : "Personel havuzu"}
              extra={
                !access?.preview &&
                worker &&
                action("profile", list("profile")[0] ?? {}, "Profili düzenle")
              }
            >
              {no(list("profile"))}
              {list("profile").map((r) => (
                <Line
                  key={r.id}
                  name={r.data.name}
                  info={r.data.experience + " · " + r.data.availability}
                  state={r.state}
                >
                  {hr && action("review", r, "İK kontrolü", { approve: true })}
                  {hr && action("review", r, "İade et", { approve: false })}
                </Line>
              ))}
            </Panel>
            <Panel
              title="Belgeler"
              extra={
                !access?.preview &&
                worker &&
                action("document", {}, "Belge ekle")
              }
            >
              {no(list("document"))}
              {list("document").map((r) => (
                <Line
                  key={r.id}
                  name={member(r.worker) + " · " + r.data.title}
                  info={"Geçerlilik " + at(r.data.until, "dd LLL yyyy")}
                  state={r.state}
                >
                  <button
                    className="quiet"
                    onClick={() =>
                      run(async () => {
                        const v = await api("act", {
                          action: "link",
                          id: r.id,
                        });
                        const link = document.createElement("a");
                        link.href = v.link;
                        link.download = "belge.jpg";
                        link.click();
                      })
                    }
                  >
                    İndir
                  </button>
                  {hr && (
                    <>
                      {action("reviewDoc", r, "Onayla", { approve: true })}
                      {action("reviewDoc", r, "İade et", { approve: false })}
                    </>
                  )}
                </Line>
              ))}
            </Panel>
            {worker && (
              <>
                <Panel title="Test hesabım">
                  <Line
                    name={bank?.data.masked ?? "Hesap eklenmedi"}
                    state={bank?.state}
                  >
                    {!access?.preview &&
                      action("account", {}, "Hesap değiştir")}
                  </Line>
                </Panel>
                {!access?.preview && (
                  <Panel title="Hesap ve gizlilik">
                    <Line name={c.site.name}>
                      {!access?.preview &&
                        action("join", {}, "Başka tesise katıl")}
                      {action("privacy", {}, "Anonimleştirme iste")}
                    </Line>
                  </Panel>
                )}
              </>
            )}
          </>
        );
      case "mine":
        return (
          <>
            <Panel title="Teklifler">
              {no(offers)}
              {workOffers}
            </Panel>
            <Panel title="Başvurularım">
              {no(list("application"))}
              {list("application").map((a) => (
                <Line
                  key={a.id}
                  name={get(a.parent)?.data.title}
                  state={a.state}
                />
              ))}
            </Panel>
            <Panel title="Vardiyalar">
              {no(assignments)}
              {assignments.map((a) => {
                const h = list("sheet", a.id)[0];
                return (
                  <Line
                    key={a.id}
                    name={a.data.title}
                    info={
                      when(a.data) +
                      (h
                        ? " · " +
                          at(h.data.rawIn, "HH:mm") +
                          " / " +
                          at(h.data.rawOut, "HH:mm") +
                          " · " +
                          (h.data.payable ?? "—") +
                          " dk"
                        : "")
                    }
                    state={h?.state ?? a.state}
                  >
                    {a.state === "active" && !h?.data.rawOut && (
                      <button onClick={() => scan(a)}>QR okut</button>
                    )}
                    {!h &&
                      a.state === "active" &&
                      action("cancel", a, "İptal et")}
                    {action("dispute", a, "İtiraz et")}
                  </Line>
                );
              })}
            </Panel>
            <Panel title="İtirazlarım">
              {no(list("dispute"))}
              {list("dispute").map((d) => (
                <Line
                  key={d.id}
                  name={d.data.reason}
                  state={d.state}
                  info={d.data.response}
                />
              ))}
            </Panel>
          </>
        );
      case "notice":
        return (
          <Panel title="Gelen kutusu">
            {no(unread)}
            {unread.map((n) => (
              <Line key={n.id} name={n.data.message} info={at(n.created)} />
            ))}
          </Panel>
        );
      case "attendance": {
        const filtered = assignments.filter(
          (r) =>
            shown.some((x) => x.id === r.parent) &&
            (!filter || r.parent === filter),
        );
        return (
          <>
            {tools}
            <select
              aria-label="Vardiya"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">Tüm vardiyalar</option>
              {shown.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.data.title}
                </option>
              ))}
            </select>
            <Panel title="Kapı hareketleri">
              {no(filtered)}
              {filtered.map((a) => {
                const h = list("sheet", a.id)[0],
                  d = h?.data;
                return (
                  <Line
                    key={a.id}
                    name={member(a.worker) + " · " + a.data.title}
                    state={h?.state ?? a.state}
                    info={
                      <>
                        {when(a.data)}
                        <br />
                        {d && (
                          <>
                            Ham: {at(d.rawIn, "HH:mm")} /{" "}
                            {at(d.rawOut, "HH:mm")} · {d.actual ?? "—"} dk ·
                            Mola {d.pause ?? "—"} dk · Fazla {d.over ?? "—"} dk
                            · Ücret {d.payable ?? "—"} dk
                            <br />
                            {d.flag}
                          </>
                        )}
                      </>
                    }
                  >
                    {lead &&
                      a.state === "active" &&
                      !d?.rawOut &&
                      action("exception", a, "İstisna aç")}
                    {lead &&
                      !h &&
                      a.state === "active" &&
                      action("absent", a, "Gelmedi")}
                    {lead && d?.rawOut && action("correct", h, "Düzelt")}
                    {lead &&
                      d?.rawOut &&
                      h.state !== "approved" &&
                      action("approveSheet", h, "Puantajı onayla", {}, true)}
                  </Line>
                );
              })}
            </Panel>
          </>
        );
      }
      case "review":
        return (
          <Panel title="İtiraz ve istisnalar">
            {no(checks)}
            {checks.map((r) => (
              <Line
                key={r.id}
                name={member(r.worker)}
                info={r.data.reason + " · " + at(r.data.at ?? r.created)}
              >
                {r.kind === "exception" ? (
                  <>
                    {action("resolveException", r, "Kabul et", {
                      approve: true,
                    })}
                    {action("resolveException", r, "Reddet", {
                      approve: false,
                    })}
                  </>
                ) : (
                  action("resolveDispute", r, "Yanıtla")
                )}
              </Line>
            ))}
          </Panel>
        );
      case "earnings":
      case "payroll":
        return (
          <>
            {finance && (
              <Panel title="Dönemler">
                {no(periods)}
                {periods.map((r) => {
                  const items = payments.filter((p) => p.data.period === r.id);
                  return (
                    <Line
                      key={r.id}
                      name={r.data.label}
                      info={
                        items.length +
                        " kişi · " +
                        money(
                          items.reduce((n, p) => n + (p.data.net ?? 0), 0),
                        ) +
                        " net · " +
                        when(r.data)
                      }
                      state={r.state}
                    >
                      {prepare && ["draft", "review"].includes(r.state) && (
                        <>
                          {file("ledger", r, "Kesinti şablonu")}
                          {action("ledger", r, "Muhasebe içe aktar")}
                        </>
                      )}
                      {approve &&
                        r.state === "review" &&
                        action("confirmPeriod", r, "Dönemi onayla")}
                      {prepare &&
                        r.state === "approved" &&
                        !list("batch", r.id).length &&
                        action("batch", r, "Ödeme grubu oluştur")}
                      {approve &&
                        r.state === "approved" &&
                        action("closePeriod", r, "Dönemi kilitle")}
                    </Line>
                  );
                })}
              </Panel>
            )}
            <Panel title={worker ? "Ödeme dökümü" : "Bordro satırları"}>
              {!c.estimates.length && no(payments)}
              {c.estimates.map((e: Obj) => (
                <Line
                  key={e.id}
                  name={e.title + " · " + money(e.amount)}
                  info={at(e.start) + " · Kesintiler öncesi"}
                  state="estimate"
                />
              ))}
              {payments.map((p) => {
                const d = p.data,
                  t = transfers.find(
                    (t) => t.parent === p.id && t.state !== "retry",
                  );
                return (
                  <Line
                    key={p.id}
                    name={
                      (worker ? "" : member(p.worker) + " · ") +
                      d.title +
                      " · " +
                      money(d.net ?? d.total)
                    }
                    info={
                      <>
                        {when(d)} · {d.minutes} dk
                        <br />
                        Brüt {money(d.gross)} · Ek{" "}
                        {money(d.premium + d.addition)} · Kesinti{" "}
                        {money(d.deduction)} · Net {money(d.net)}
                        {finance && " · Maliyet " + money(d.cost)}
                        <br />
                        {t && (
                          <>
                            Test bankası · {t.data.masked} · {t.data.ref}
                          </>
                        )}
                      </>
                    }
                    state={
                      t?.state === "sent"
                        ? "Bankaya gönderildi"
                        : (t?.state ?? p.state)
                    }
                  >
                    {file("slip", p, "Döküm")}
                  </Line>
                );
              })}
            </Panel>
            {finance && (
              <Panel title="Fark kayıtları">
                {no(list("difference"))}
                {list("difference").map((r) => (
                  <Line
                    key={r.id}
                    name={member(r.worker)}
                    info={r.data.reason + " · " + r.data.patch.payable + " dk"}
                  />
                ))}
              </Panel>
            )}
          </>
        );
      case "bank":
        return (
          <>
            <Panel title="Ödeme grupları">
              {no(list("batch"))}
              {list("batch").map((r) => (
                <Line
                  key={r.id}
                  name={r.data.label + " · " + money(r.data.total)}
                  info={
                    c.site.name +
                    " · " +
                    r.data.count +
                    " satır · " +
                    r.id.slice(0, 8)
                  }
                  state={r.state === "sent" ? "Bankaya gönderildi" : r.state}
                >
                  {approve &&
                    r.state === "preparing" &&
                    action("approveBatch", r, "Grubu onayla")}
                  {prepare && r.state === "approved" && (
                    <>
                      {file("out", r, "Test CSV")}
                      {action("send", r, "Gönderildi olarak işaretle")}
                    </>
                  )}
                  {prepare &&
                    ["sent", "review", "settled"].includes(r.state) && (
                      <>
                        {file("result", r, "Örnek sonuç")}
                        {action("reconcile", r, "Sonuç yükle")}
                      </>
                    )}
                </Line>
              ))}
            </Panel>
            <Panel title="Ödeme satırları">
              {no(transfers)}
              {transfers.map((t) => (
                <Line
                  key={t.id}
                  name={member(t.worker) + " · " + money(t.data.amount)}
                  info={t.data.ref + " · " + t.data.masked}
                  state={t.state === "sent" ? "Bankaya gönderildi" : t.state}
                >
                  {approve &&
                    t.state === "failed" &&
                    action("retry", t, "Tekrarı onayla")}
                  {prepare &&
                    t.state === "retry" &&
                    !t.data.replacement &&
                    action("regroup", t, "Yeni grup")}
                </Line>
              ))}
            </Panel>
            <Panel title="İnceleme geçmişi">
              {no(list("result").filter((r) => r.state === "review"))}
              {list("result")
                .filter((r) => r.state === "review")
                .map((r) => (
                  <Line
                    key={r.id}
                    name={r.data.reference}
                    info={at(r.created)}
                  />
                ))}
            </Panel>
            {approve && (
              <Panel title="Bekleyen hesap onayları">
                {list("bank")
                  .filter((r) => r.state === "pending")
                  .map((r) => (
                    <Line
                      key={r.id}
                      name={member(r.worker)}
                      info={r.data.masked}
                    >
                      {action("verifyBank", r, "Hesabı onayla")}
                    </Line>
                  ))}
              </Panel>
            )}
          </>
        );
      case "reports": {
        const visible = payments.filter(
            (p) =>
              (!date || at(p.data.start, "yyyy-MM-dd") === date) &&
              (!unit || p.dept === unit),
          ),
          included = assignments.filter((a) =>
            shown.some((r) => r.id === a.parent),
          ),
          hours = sheets.filter((h) => included.some((a) => a.id === h.parent));
        return (
          <>
            {tools}
            <Panel
              title={
                c.site.name +
                " · " +
                (department(unit) || "Tüm bölümler") +
                " · " +
                (date || "Tüm tarihler")
              }
            >
              {finance ? (
                <>
                  <Line
                    name="İşveren maliyeti"
                    info={money(
                      visible.reduce((n, p) => n + (p.data.cost ?? 0), 0),
                    )}
                  />
                  <Line
                    name="Ödenen / bekleyen"
                    info={
                      visible.filter((p) =>
                        transfers.some(
                          (t) => t.parent === p.id && t.state === "paid",
                        ),
                      ).length +
                      " / " +
                      visible.filter(
                        (p) =>
                          !transfers.some(
                            (t) => t.parent === p.id && t.state === "paid",
                          ),
                      ).length
                    }
                  />
                </>
              ) : (
                <>
                  <Line
                    name="Dolan / talep edilen"
                    info={
                      included.filter((a) => a.state === "active").length +
                      " / " +
                      shown.reduce((n, r) => n + r.data.capacity, 0)
                    }
                  />
                  <Line
                    name="Geç / gelmedi"
                    info={
                      hours.filter(
                        (h) => h.data.rawIn > get(h.parent)?.data.start,
                      ).length +
                      " / " +
                      included.filter((r) => r.state === "absent").length
                    }
                  />
                  <Line
                    name="Düzeltilen puantaj oranı"
                    info={
                      hours.length
                        ? Math.round(
                            (hours.filter((h) => list("change", h.id).length)
                              .length /
                              hours.length) *
                              100,
                          ) + "%"
                        : "—"
                    }
                  />
                </>
              )}
            </Panel>
          </>
        );
      }
      case "settings":
        return (
          <>
            <Panel
              title={c.site.name}
              extra={
                !access?.preview &&
                action(
                  "openSite",
                  {},
                  role === "admin" ? "Tesis ekle" : "Şirket oluştur",
                )
              }
            >
              <Line
                name={c.site.gate}
                info={c.site.slug + " · " + c.site.zone}
              />
              {role === "admin" && (
                <>
                  <Line name="Politikalar">
                    {action("policy", {}, "Ayarları yönet")}
                    {action("rule", {}, "Ücret kuralı ekle")}
                  </Line>
                  <Line name={c.depts.map((d: Obj) => d.label).join(" · ")}>
                    {action("department", {}, "Departman ekle")}
                  </Line>
                </>
              )}
            </Panel>
            {role === "admin" && (
              <Panel
                title="Üyeler"
                extra={!access?.preview && action("member", {}, "Üye ekle")}
              >
                {c.members.map((m: Obj) => (
                  <Line key={m.id} name={m.name} info={roles[m.role]}>
                    {!access?.preview &&
                      !["admin", "worker"].includes(m.role) &&
                      action("role", m, "Rol değiştir")}
                    {!access?.preview &&
                      m.role !== "admin" &&
                      action(
                        "toggle",
                        m,
                        m.enabled ? "Devre dışı bırak" : "Etkinleştir",
                      )}
                  </Line>
                ))}
              </Panel>
            )}
          </>
        );
      case "audit":
        return (
          <>
            {!access?.preview && (
              <Panel title="Veri talepleri">
                {no(list("privacy"))}
                {list("privacy").map((r) => (
                  <Line key={r.id} name={member(r.worker)} state={r.state}>
                    {r.state === "pending" &&
                      action("anonymize", r, "Anonimleştir")}
                  </Line>
                ))}
              </Panel>
            )}
            <Panel title="Denetim izi">
              {no(list("audit"))}
              {list("audit").map((r) => (
                <Line
                  key={r.id}
                  name={r.data.action + " · " + member(r.data.actor)}
                  info={
                    at(r.created) +
                    " · " +
                    (r.parent ?? r.data.target ?? "Tesis") +
                    " " +
                    (r.data.reason ?? "")
                  }
                />
              ))}
            </Panel>
          </>
        );
    }
  }
  const navigation = tabs[role];
  return (
    <div className={"shell " + (worker ? "worker" : "")}>
      <nav className={menu ? "open" : ""}>
        <header>
          <Logo />
          <button
            className="mobile icon"
            aria-label="Menüyü kapat"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </header>
        <div className="tenant">
          <Building2 />
          <div>
            {c.site.name}
            <small>
              {c.site.policy.brand} · {roles[role]}
            </small>
          </div>
        </div>
        <small className="caption">
          {finance ? "FİNANS" : worker ? "ÇALIŞAN" : "OPERASYON"}
        </small>
        {navigation.map((p: string) => {
          const Icon = icons[p];
          return (
            <button
              key={p}
              aria-current={page === p ? "page" : undefined}
              onClick={() => go(p)}
            >
              <Icon />
              {pages[p]}
              {p === "applications" && pending.length > 0 && (
                <b>{pending.length}</b>
              )}
            </button>
          );
        })}
        <footer>
          {c.other
            .filter((x: Obj) => x.slug !== c.site.slug || x.role !== role)
            .map((x: Obj) => (
              <button
                key={x.slug + x.role}
                onClick={() => act("context", {}, "Tesis değiştir", x)}
              >
                {x.name} · {roles[x.role]}
              </button>
            ))}
          <small>
            {access.preview ? "Önizleme" : "Yerel pilot"} · Test verisi
          </small>
          <button onClick={logout}>
            <LogOut />
            Çıkış yap
          </button>
        </footer>
      </nav>
      <main>
        <header className="top">
          <button
            className="mobile icon"
            aria-label="Menü"
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </button>
          <span>{c.site.name}</span>
          <div className="spacer" />
          <button aria-label="Yenile" className="icon" onClick={load}>
            <RefreshCw />
          </button>
          <i>{u.name.slice(0, 1).toLocaleUpperCase("tr")}</i>
          <span>{roles[role]}</span>
        </header>
        <div className="inner">
          {access.preview && (
            <p className="test">
              Korumalı önizleme · Yalnızca sentetik test verisi kullanın.
            </p>
          )}
          <header className="heading">
            <div>
              <small>
                {at(c.now, "d LLLL yyyy, cccc")} · {c.site.zone}
              </small>
              <h1>{headline}</h1>
            </div>
            {(hr || lead) && ["home", "shifts"].includes(page) && (
              <button onClick={() => act("request", {}, "Yeni talep")}>
                <Plus />
                Yeni talep
              </button>
            )}
            {prepare &&
              page === "payroll" &&
              action("period", {}, "Dönem oluştur", {}, true)}
            {worker && (
              <button className="desktop" onClick={() => scan()}>
                <QrCode />
                QR okut
              </button>
            )}
          </header>
          {finance || page === "earnings" ? (
            <p className="test">Test bankası · Para transferi yapılmaz.</p>
          ) : null}
          {error && <p role="alert">{error}</p>}
          {content()}
        </div>
      </main>
      {worker && (
        <div className="dock">
          {["home", "jobs", "scan", "mine", "earnings"].map((p) => {
            const Icon = icons[p] ?? QrCode;
            return (
              <button
                key={p}
                aria-current={page === p ? "page" : undefined}
                onClick={() => (p === "scan" ? scan() : go(p))}
              >
                <Icon />
                {p === "home" ? "Ana sayfa" : pages[p]}
              </button>
            );
          })}
        </div>
      )}
      {dialog}
      {(msg || busy) && (
        <output>
          {busy ? (
            "Hazırlanıyor…"
          ) : (
            <>
              <Check />
              {msg}
            </>
          )}
        </output>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => undefined);
