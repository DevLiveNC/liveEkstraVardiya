import { useCallback, useEffect, useState } from "react";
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
  MessageSquare,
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
  Empty,
  money,
  useZone,
  type Obj,
} from "./controls";
import { roles, pages, states } from "./tr";
import { Actions, download } from "./Actions";
import "./style.css";
import "./craft.css";
import {
  tabs,
  legacyListing,
  pageFor,
  routeFor,
  workerListing,
  applicationListing,
  conversationLink,
} from "./routes";
import { Line, Panel } from "./ui/Panel";
import { Gate } from "./features/gate/Gate";
import { NavDrawer } from "./ui/NavDrawer";
import { Landing, publicPath } from "./features/public/Landing";
import { Onboarding } from "./features/onboarding/Onboarding";
import { ShiftCalendar } from "./features/hotel/Calendar";
import { TalentPool } from "./features/hotel/TalentPool";
import { HotelOverview } from "./features/hotel/Overview";
import { hotelNavigation } from "./features/hotel/workspace";
import { FinanceBrief } from "./features/hotel/FinanceBrief";
import { Recruitment, RecruitmentBrief } from "./features/hotel/Recruitment";
import { PlatformOverview } from "./features/platform/Overview";
import { Recommendations } from "./features/Recommendations";
import { Inbox } from "./features/communication/Inbox";
import { Earnings } from "./features/worker/Earnings";
import { Career } from "./features/worker/Career";
import { OverviewCards } from "./features/worker/OverviewCards";
import { WorkerJobs } from "./features/worker/Jobs";
import {
  ApplicationList,
  ApplicationDetail,
  OfferHistory,
} from "./features/worker/Applications";
import { withinQrWindow, workerOverview } from "./features/worker/overview";
import { RecoveryCode, ResetPassword } from "./features/onboarding/Recovery";
import "./workspace-design.css";

const icons: Obj = {
  home: LayoutGrid,
  shifts: CalendarDays,
  operations: Building2,
  applications: FileText,
  pool: UsersRound,
  attendance: Clock3,
  review: ClipboardCheck,
  reports: ChartNoAxesCombined,
  payroll: Wallet,
  bank: Building2,
  earnings: Wallet,
  jobs: Search,
  myApplications: FileText,
  myOffers: ClipboardCheck,
  mine: CalendarDays,
  profile: CircleUser,
  notice: Bell,
  messages: MessageSquare,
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
const pageGuide: Record<string, string> = {
  home: "Güncel vardiyaları, personel ihtiyacını ve tamamlanması gereken işleri bir arada takip edin.",
  operations: "Personel talebini hazırlayın, onay adımlarını izleyin ve açık ilanları düzenleyin.",
  shifts: "Vardiya planını, kontenjanı ve iş alanlarına göre atamaları inceleyin.",
  applications: "Başvuruları ve teklifler için gerekli kararları aynı çalışma alanında yönetin.",
  pool: "Tesisin aday havuzunda uygunluk durumunu inceleyin ve davetleri takip edin.",
  attendance: "Giriş ve çıkış kayıtlarını, mola ve puantaj durumlarını kontrol edin.",
  review: "İtirazları ve istisnaları yetki kapsamınızda çözümleyin.",
  reports: "Seçilen tarih ve departmana ait operasyon veya finans verisini inceleyin.",
  payroll: "Örnek bordro dönemlerini ve ödeme hazırlığı veya onay adımlarını izleyin.",
  bank: "Örnek ödeme grupları ile mutabakat sonuçlarını kontrol edin.",
  jobs: "Size uygun yayınlanmış vardiyaları bulun ve ilan bilgilerini inceleyin.",
  mine: "Teyitli vardiyalarınızı ve giriş-çıkış işlemlerinizi takip edin.",
  myApplications: "Başvurularınızın durumunu ve önceki kayıtlarınızı inceleyin.",
  myOffers: "Vardiya tekliflerinin yanıt sürelerini kontrol edin.",
  earnings: "Tahmini, onaylanan ve örnek ödenen kazanç ayrıntılarını inceleyin.",
  profile: "Tesis profilinizi, yeterlilik ve test belgelerinizi yönetin.",
  notice: "Tesis bildirimlerini ve ilgili işlemleri takip edin.",
  messages: "Yetkiniz kapsamındaki konuşmaları görüntüleyin.",
  settings: "Yetkiniz içindeki çalışma alanı yapılandırmalarını yönetin.",
  audit: "Yetki kapsamındaki işlem ve denetim kayıtlarını inceleyin.",
};
function App() {
  const [ctx, setCtx] = useState<Obj | null>(),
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
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const status = () => setOffline(!navigator.onLine);
    window.addEventListener("online", status);
    window.addEventListener("offline", status);
    return () => {
      window.removeEventListener("online", status);
      window.removeEventListener("offline", status);
    };
  }, []);
  const [pathname, setPathname] = useState(() => location.pathname);
  const page = ctx ? pageFor(ctx.user.role, pathname, ctx.site.slug) : "";
  const oldLink = legacyListing(pathname);
  const linkId = oldLink?.site === ctx?.site.slug ? oldLink?.id : undefined;
  const applicationId = applicationListing(pathname);

  useEffect(() => {
    const onPop = () => {
      setPathname(location.pathname);
      setMenu(false);
      setQ("");
      setDate("");
      setFilter("");
      setUnit("");
      setSelected([]);
      setAttendanceFilter("");
      setFinanceStatus("");
      setFinanceDept("");
      setModal(undefined);
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);
  const closeMenu = useCallback(() => {
    setMenu(false);
    requestAnimationFrame(() =>
      document
        .getElementById("mobile-menu-trigger")
        ?.focus({ preventScroll: true }),
    );
  }, []);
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
        if (
          mode.privateSite === "concorde" &&
          ["/", "/giris", "/kayit"].includes(location.pathname)
        ) {
          const panel = routeFor(snapshot.user.role, "home");
          history.replaceState(null, "", panel);
          setPathname(panel);
        }
        useZone(snapshot.site.zone);
        document.documentElement.style.setProperty(
          "--tenant-accent",
          snapshot.site.policy.color,
        );
        for (let i = 1; i < Math.ceil(snapshot.total / 250); i++) {
          const next = await api("view?page=" + i);
          if (!next || next.user.id !== snapshot.user.id)
            throw Error("Oturum değişti.");
          snapshot.rows.push(...next.rows);
        }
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
    const id = setInterval(
      () => {
        if (!document.hidden) void load();
      },
      18000 + Math.floor(Math.random() * 4000),
    );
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
  function go(next: string, context?: { date?: string; unit?: string }) {
    setMsg("");
    setMenu(false);
    if (ctx) {
      const target = routeFor(ctx.user.role, next);
      if (target !== location.pathname) history.pushState(null, "", target);
      setPathname(target);
    }
    setQ("");
    setDate(context?.date ?? "");
    setFilter("");
    setUnit(context?.unit ?? "");
    setSelected([]);
    setAttendanceFilter("");
    setFinanceStatus("");
    setFinanceDept("");
    window.scrollTo(0, 0);
    requestAnimationFrame(() =>
      document.getElementById("page-heading")?.focus({ preventScroll: true }),
    );
  }
  function openConversation(id?: string) {
    if (!ctx) return;
    go("messages");
    if (id) {
      const path = routeFor(ctx.user.role, "messages") + "/" + id;
      history.replaceState(null, "", path);
      setPathname(path);
    }
  }
  function contact(r: Obj) {
    void run(async () => {
      const reply = await api("act", { action: "chatOpen", id: r.id });
      if (!reply) throw Error("Oturumunuzu tekrar açın.");
      openConversation(reply.id);
    });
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
  const [jobRevision, setJobRevision] = useState(0);
  const [shiftPeriod, setShiftPeriod] = useState("all");
  const [messageCount, setMessageCount] = useState(0);
  const [attendanceFilter, setAttendanceFilter] = useState("");
  const [financeStatus, setFinanceStatus] = useState("");
  const [platformRevision, setPlatformRevision] = useState(0);
  const [financeDept, setFinanceDept] = useState("");
  const [cvApplication, setCvApplication] = useState("");
  const [talentRevision, setTalentRevision] = useState(0);
  const [kanban, setKanban] = useState(false);
  const [bulkResults, setBulkResults] = useState<Obj[]>([]);
  const [careerRevision, setCareerRevision] = useState(0);
  async function success(result: Obj, reviewAfterDraft = false) {
    if (
      modal?.action === "apply" ||
      modal?.action === "withdrawApplication" ||
      modal?.action === "respond"
    )
      setJobRevision((n) => n + 1);
    if (
      ["talentEdit", "inviteWorker", "review", "reviewDoc"].includes(
        modal?.action,
      )
    )
      setTalentRevision((n) => n + 1);
    if (
      [
        "platformTier",
        "platformReview",
        "platformBulletin",
        "openSite",
      ].includes(modal?.action)
    )
      setPlatformRevision((n) => n + 1);
    if (Array.isArray(result.results)) setBulkResults(result.results);
    if (modal?.action === "appealEvaluation") setCareerRevision((n) => n + 1);
    setModal(undefined);
    setSelected([]);
    const scanReceipt =
      modal?.action === "scan" && result.id
        ? ((
            {
              in: "Giriş",
              out: "Çıkış",
              breakStart: "Mola başlangıcı",
              breakEnd: "Mola bitişi",
            } as Record<string, string>
          )[modal.extra?.dir] ?? "Yoklama")
        : undefined;
    setMsg(
      scanReceipt
        ? scanReceipt + " sunucu tarafından kaydedildi."
        : result.results
          ? result.results
              .map((r: Obj) => r.id.slice(0, 5) + " " + (r.error ?? "✓"))
              .join(" · ")
          : result.requests
            ? result.requests.length +
              " vardiya talebi taslak olarak oluşturuldu."
            : result.publication === "published"
              ? "İlan yayınlandı. Başvuruya açık pozisyonlar aday ilanlarında görünür."
              : result.publication === "pending"
                ? "Talep İK onayına gönderildi. Henüz adaylara açık değil."
                : "İşlem kaydedildi.",
    );
    await load();
    if (reviewAfterDraft && modal?.action === "request" && result.id) {
      const byHR = ctx?.user.role === "hr";
      act(
        byHR ? "publish" : "submit",
        { id: result.id, data: { venue: result.venue } },
        byHR ? "Yayın önizlemesi" : "Onay önizlemesi",
      );
    }
  }
  if (ctx === undefined)
    return (
      <main className="center" aria-busy={!error}>
        <p role={error ? "alert" : "status"}>{error || "Hazırlanıyor…"}</p>
        {error && <button onClick={load}>Yenile</button>}
      </main>
    );
  if (!access?.unlocked) return <PreviewAccess unlocked={load} />;
  if (!ctx && !access.preview && pathname === "/parola")
    return <ResetPassword />;
  if (!ctx)
    return publicPath(pathname) || pathname === "/pilot" ? (
      <Landing
        path={pathname === "/pilot" ? "/" : pathname}
        preview={access.preview}
        privateConcorde={access.privateSite === "concorde"}
      />
    ) : (
      <Login
        onLogin={load}
        preview={access.preview}
        privateConcorde={access.privateSite === "concorde"}
      />
    );
  const c = ctx,
    u = c.user,
    role = u.role,
    worker = role === "worker",
    hr = role === "hr",
    lead = role === "lead",
    prepare = role === "prepare",
    approve = role === "approve";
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
  const qrEligible = (r?: Obj) =>
    !!r &&
    !offline &&
    withinQrWindow(r.data.start, r.data.end, c.now, Number(c.qrWindow ?? 90));
  const workerTotals = worker
    ? workerOverview(
        all as Parameters<typeof workerOverview>[0],
        c.estimates,
        c.now,
      )
    : null;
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
      privateConcorde={access.privateSite === "concorde"}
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
  function scan(a = upcoming, direction?: "breakStart" | "breakEnd") {
    if (!qrEligible(a)) {
      setError(
        offline
          ? "Bağlantı yok; giriş veya çıkış kaydedilemez."
          : "Şu anda QR okutulabilecek teyitli vardiya yok.",
      );
      return;
    }
    const events = list("event", a.id);
    const dir =
      direction ?? (events.some((r) => r.state === "in") ? "out" : "in");
    if (
      dir === "out" &&
      events.some((r) => r.state === "breakStart") &&
      !events.some((r) => r.state === "breakEnd")
    ) {
      setError("Çıkıştan önce Vardiyalarım ekranından molayı bitirin.");
      return;
    }
    act(
      "scan",
      a,
      {
        in: "QR ile giriş",
        out: "QR ile çıkış",
        breakStart: "QR ile molaya başla",
        breakEnd: "QR ile molayı bitir",
      }[dir],
      { dir },
    );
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
      {(q || unit || date) && (
        <button className="quiet filter-reset" type="button" onClick={() => { setQ(""); setUnit(""); setDate(""); }}>
          Filtreleri temizle
        </button>
      )}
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
  const headline =
    worker && page === "home"
      ? "Merhaba, " + u.name.split(" ")[0]
      : role === "platform" && page === "settings"
        ? "Platform genel bakış"
        : (names[page] ?? pages[page]);
  const editableApplication = (r: Obj) =>
    ["pending", "reserve", "expired"].includes(r.state);
  const applicant = list("application").filter((a) => {
    const shift = get(a.parent),
      search = q.trim().toLocaleLowerCase("tr");
    return (
      (!unit || shift?.dept === unit) &&
      (!date || at(shift?.data.start, "yyyy-MM-dd") === date) &&
      (!filter || a.state === filter) &&
      (!search ||
        [member(a.worker), shift?.data.title].some((x) =>
          String(x ?? "")
            .toLocaleLowerCase("tr")
            .includes(search),
        ))
    );
  });
  const periods = list("period"),
    payments = list("pay"),
    transfers = list("transfer");
  const bank = list("bank")[0];
  const finance = prepare || approve;
  const unread = list("notice").filter((r) => r.state === "new");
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
                    {qrEligible(upcoming) && (
                      <button onClick={() => scan()}>
                        <QrCode />
                        QR okut
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    onClick={() => go(offers.length ? "myOffers" : "jobs")}
                  >
                    {offers.length ? "Teklifi incele" : "İlanları gör"}
                    <ArrowRight />
                  </button>
                )}
              </section>
              {workerTotals && <OverviewCards summary={workerTotals} go={go} />}
              <Recommendations worker navigate={go} />
              {offers.length > 0 && (
                <Panel title="Teklifler">{workOffers}</Panel>
              )}
              <Panel
                title="Başvurularım"
                extra={
                  <button
                    className="quiet"
                    onClick={() => go("myApplications")}
                  >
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
              <Panel title="Takvim özeti">
                {no(active.filter((r) => r.data.start > c.now))}
                {active
                  .filter((r) => r.data.start > c.now)
                  .sort((a, b) => a.data.start - b.data.start)
                  .slice(0, 3)
                  .map((r) => (
                    <Line
                      key={r.id}
                      name={r.data.title}
                      info={when(r.data)}
                      state="confirmed"
                    />
                  ))}
              </Panel>
              <Panel
                title="Başvurusu açık ilanlar"
                extra={
                  <button className="quiet" onClick={() => go("jobs")}>
                    Tüm ilanlara git
                  </button>
                }
              >
                {no(
                  shifts.filter(
                    (r) => r.state === "published" && r.data.deadline > c.now,
                  ),
                )}
                {shifts
                  .filter(
                    (r) => r.state === "published" && r.data.deadline > c.now,
                  )
                  .slice(0, 3)
                  .map(shiftLine)}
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
            <HotelOverview
              key={c.site.id + ":" + role}
              c={c}
              navigate={go}
              offline={offline}
              tabs={tabs[role]}
              selectSite={(m) => act("context", {}, "Tesis değiştir", m)}
            />
            {(hr || lead) && <RecruitmentBrief c={c} navigate={go} />}
            {["hr", "lead"].includes(role) && (
              <Recommendations worker={false} navigate={go} />
            )}
          </>
        );
      case "operations":
        return (
          <Recruitment
            key={c.site.id}
            c={c}
            canPublish={hr}
            offline={offline}
            navigate={go}
            open={act}
          />
        );
      case "jobs":
        return (
          <WorkerJobs
            key={c.site.id + ":" + jobRevision}
            site={c.site.slug}
            depts={c.depts}
            listing={workerListing(pathname) ?? linkId}
            apply={(r) => act("apply", r, "Başvur")}
          />
        );
      case "shifts":
        return (
          <>
            {tools}
            <ShiftCalendar
              rows={shown}
              assignments={assignments}
              now={c.now}
              member={member}
              mayMove={hr}
              move={(r, change) =>
                act(
                  "editShift",
                  r,
                  "Vardiya tarihini değiştir",
                  change
                    ? { proposedStart: change.start, proposedEnd: change.end }
                    : {},
                )
              }
            />
            <Panel title={shown.length + " vardiya"} description="Seçilen filtrelere göre görev, vardiya saati, kontenjan ve işlem durumu.">
              {no(shown)}
              {shown.map(shiftLine)}
            </Panel>
          </>
        );
      case "applications": {
        const card = (a: Obj) => (
          <Line
            key={a.id}
            tag={
              editableApplication(a) ? (
                <input
                  type="checkbox"
                  aria-label={member(a.worker)}
                  checked={selected.includes(a.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, a.id]
                        : selected.filter((id) => id !== a.id),
                    )
                  }
                />
              ) : null
            }
            name={member(a.worker)}
            info={
              get(a.parent)?.data.title + " · " + at(get(a.parent)?.data.start)
            }
            state={a.state}
          >
            <button className="quiet" onClick={() => contact(a)}>
              Adaya mesaj
            </button>
            {editableApplication(a) && (
              <>
                {action("decide", a, "Teklif ver", { decision: "offer" }, true)}
                {action("decide", a, "Yedek", { decision: "reserve" })}
                {action("decide", a, "Reddet", { decision: "reject" })}
              </>
            )}
            <button
              className="quiet"
              onClick={() =>
                setCvApplication((id) => (id === a.id ? "" : a.id))
              }
            >
              {cvApplication === a.id
                ? "Kariyer profilini kapat"
                : "Kariyer profili"}
            </button>
          </Line>
        );
        const columns = [
          { name: "İnceleme", states: ["pending", "expired"] },
          { name: "Yedekler", states: ["reserve"] },
          { name: "Teklif ve teyit", states: ["offered", "confirmed"] },
          {
            name: "Kapananlar",
            states: ["cancel", "declined", "reject", "absent", "withdrawn"],
          },
        ];
        return (
          <>
            {tools}
            <Panel
              title="Aday değerlendirme"
              extra={
                <button
                  className="quiet"
                  type="button"
                  aria-pressed={kanban}
                  onClick={() => setKanban(!kanban)}
                >
                  {kanban ? "Liste görünümü" : "Pano görünümü"}
                </button>
              }
            >
              <div className="career-actions">
                <label>
                  Başvuru durumu
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">Tümü</option>
                    {[...new Set(list("application").map((r) => r.state))].map(
                      (k) => (
                        <option key={k} value={k}>
                          {states[k] ?? k}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                {selected.length > 0 && (
                  <>
                    <span>{selected.length} başvuru seçildi</span>
                    {action(
                      "bulk",
                      {},
                      "Toplu teklif",
                      { ids: selected, decision: "offer" },
                      true,
                    )}
                    {action(
                      "bulk",
                      {},
                      "Toplu yedeğe al",
                      { ids: selected, decision: "reserve" },
                      true,
                    )}
                  </>
                )}
              </div>
              {kanban ? (
                <div className="hr-kanban">
                  {columns.map((col) => {
                    const rows = applicant.filter((r) =>
                      col.states.includes(r.state),
                    );
                    return (
                      <section key={col.name} aria-label={col.name}>
                        <h3>
                          {col.name} · {rows.length}
                        </h3>
                        {no(rows)}
                        {rows.map(card)}
                      </section>
                    );
                  })}
                </div>
              ) : (
                <>
                  {no(applicant)}
                  {applicant.map(card)}
                </>
              )}
            </Panel>
            {bulkResults.length > 0 && (
              <Panel title="Toplu işlem sonuçları">
                {bulkResults.map((r, i) => (
                  <Line
                    key={i}
                    name={member(get(r.id)?.worker)}
                    state={r.ok ? "approved" : "reject"}
                    info={r.error ?? "İşlendi"}
                  />
                ))}
              </Panel>
            )}
            {cvApplication && (
              <Career key={cvApplication} application={cvApplication} />
            )}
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
            <Panel title="Vardiya davetleri">
              {no(list("invitation"))}
              {list("invitation").map((r) => (
                <Line
                  key={r.id}
                  name={member(r.worker)}
                  state={
                    r.state === "sent" && r.data.deadline <= c.now
                      ? "expired"
                      : r.state
                  }
                  info={r.data.title + " · " + at(r.data.deadline)}
                />
              ))}
            </Panel>
          </>
        );
      }
      case "profile":
      case "pool":
        return (
          <>
            {worker && !access?.preview && <RecoveryCode />}
            {worker && list("profile").length > 0 && (
              <Career
                revision={careerRevision}
                appeal={(r) =>
                  act("appealEvaluation", r, "Değerlendirmeye itiraz et")
                }
              />
            )}
            {hr && (
              <Panel title="Değerlendirme itirazları">
                {no(list("evaluation").filter((r) => r.state === "contested"))}
                {list("evaluation")
                  .filter((r) => r.state === "contested")
                  .map((r) => (
                    <Line
                      key={r.id}
                      name={member(r.worker)}
                      state={r.state}
                      info={r.data.appeal}
                    >
                      {r.data.author !== c.user.id && (
                        <>
                          {action(
                            "resolveEvaluation",
                            r,
                            "Değerlendirmeyi geri al",
                            { approve: true },
                          )}
                          {action(
                            "resolveEvaluation",
                            r,
                            "Değerlendirmeyi koru",
                            { approve: false },
                          )}
                        </>
                      )}
                    </Line>
                  ))}
              </Panel>
            )}

            {worker && !access?.preview && !list("profile").length && (
              <Onboarding
                done={() => {
                  setMsg("Profil İK incelemesine gönderildi.");
                  void load();
                }}
              />
            )}

            {hr ? (
              <TalentPool
                key={c.site.id}
                offline={offline}
                revision={c.now + talentRevision}
                edit={(r) =>
                  act("talentEdit", { id: r.id, data: r }, "İK notu ve grup")
                }
                invite={(r, choices) =>
                  act(
                    "inviteWorker",
                    { id: r.id, data: { ...r, choices } },
                    "Vardiyaya davet et",
                  )
                }
                review={(r) => (
                  <>
                    {action("review", r, "İK kontrolü", { approve: true })}
                    {action("review", r, "İade et", { approve: false })}
                  </>
                )}
              />
            ) : (
              <Panel
                title="Bilgilerim"
                extra={
                  !access?.preview &&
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
                  />
                ))}
              </Panel>
            )}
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
      case "myApplications":
        return applicationId ? (
          <ApplicationDetail
            contact={(r) => contact(r)}
            id={applicationId}
            revision={jobRevision}
            withdraw={(r) =>
              act("withdrawApplication", r, "Başvuruyu geri çek")
            }
          />
        ) : (
          <ApplicationList rows={list("application")} shift={get} />
        );
      case "myOffers":
        return (
          <OfferHistory
            offers={list("offer")}
            now={c.now}
            respond={(r, accept) =>
              act("respond", r, accept ? "Kabul et" : "Reddet", { accept })
            }
          />
        );
      case "mine": {
        const period = (a: Obj) =>
          a.state === "cancel"
            ? "cancel"
            : a.data.start > c.now && a.state === "active"
              ? "upcoming"
              : a.data.end > c.now && a.state === "active"
                ? "active"
                : "past";
        const visibleShifts = assignments
          .filter((a) => shiftPeriod === "all" || period(a) === shiftPeriod)
          .sort((a, b) => a.data.start - b.data.start);
        return (
          <>
            <Panel title="Teklifler">
              {no(offers)}
              {workOffers}
            </Panel>
            <Panel
              title="Vardiya takvimim"
              extra={
                <label>
                  Dönem
                  <select
                    value={shiftPeriod}
                    onChange={(e) => setShiftPeriod(e.target.value)}
                  >
                    <option value="all">Tümü</option>
                    <option value="active">Devam eden</option>
                    <option value="upcoming">Gelecek</option>
                    <option value="past">Geçmiş</option>
                    <option value="cancel">İptal</option>
                  </select>
                </label>
              }
            >
              {no(visibleShifts)}
              {visibleShifts.map((a) => {
                const h = list("sheet", a.id)[0];
                const marks = list("event", a.id);
                const breakStart = marks.find((r) => r.state === "breakStart");
                const breakEnd = marks.find((r) => r.state === "breakEnd");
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
                          " dk · Mola " +
                          (h.data.pause ??
                            (breakStart && !breakEnd ? "sürüyor" : "—"))
                        : "")
                    }
                    state={h?.state ?? a.state}
                  >
                    {a.state === "active" &&
                      !h?.data.rawOut &&
                      qrEligible(a) && (
                        <button onClick={() => scan(a)}>QR okut</button>
                      )}
                    {h?.data.rawIn &&
                      !h.data.rawOut &&
                      !breakEnd &&
                      qrEligible(a) && (
                        <button
                          className="quiet"
                          onClick={() =>
                            scan(a, breakStart ? "breakEnd" : "breakStart")
                          }
                        >
                          {breakStart ? "Molayı bitir" : "Molaya başla"}
                        </button>
                      )}
                    {a.state === "active" && (
                      <button className="quiet" onClick={() => contact(a)}>
                        Vardiya hakkında mesaj
                      </button>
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
      }
      case "messages":
        return (
          <Inbox
            role={role}
            site={c.site.id}
            active={conversationLink(pathname)}
            open={openConversation}
            onUpdate={setMessageCount}
          />
        );
      case "notice":
        return (
          <>
            <Panel title="Vardiya davetlerim">
              {no(list("invitation"))}
              {list("invitation").map((r) => {
                const open = r.state === "sent" && r.data.deadline > c.now;
                return (
                  <Line
                    key={r.id}
                    name={r.data.title}
                    info={
                      r.data.venue +
                      " · " +
                      when(r.data) +
                      " · Son başvuru " +
                      at(r.data.deadline)
                    }
                    state={!open && r.state === "sent" ? "expired" : r.state}
                  >
                    {open && (
                      <>
                        {action("respondInvite", r, "Daveti kabul et", {
                          accept: true,
                        })}
                        {action("respondInvite", r, "Daveti reddet", {
                          accept: false,
                        })}
                      </>
                    )}
                  </Line>
                );
              })}
            </Panel>
            <Panel
              title="Gelen kutusu"
              extra={
                <button className="quiet" onClick={() => go("messages")}>
                  Mesajlar
                </button>
              }
            >
              {no(list("notice"))}
              {list("notice").map((n) => (
                <Line
                  key={n.id}
                  name={n.data.message}
                  info={at(n.created)}
                  state={n.state}
                >
                  {n.state === "new" && (
                    <button
                      className="quiet"
                      onClick={() =>
                        void run(async () => {
                          await api("act", { action: "noticeRead", id: n.id });
                          await load();
                        })
                      }
                    >
                      Okundu işaretle
                    </button>
                  )}
                  {list("offer").some((o) => o.id === n.parent) && (
                    <button className="quiet" onClick={() => go("myOffers")}>
                      Tekliflere git
                    </button>
                  )}
                  {list("pay").some((p) => p.id === n.parent) ||
                  list("transfer").some((t) => t.id === n.parent) ? (
                    <button className="quiet" onClick={() => go("earnings")}>
                      Kazanca git
                    </button>
                  ) : null}
                </Line>
              ))}
            </Panel>
          </>
        );
      case "attendance": {
        const status = (r: Obj) => {
          const d = list("sheet", r.id)[0]?.data;
          if (r.state === "absent") return "absent";
          if (d?.rawOut) return "out";
          if (d?.rawIn) return d.rawIn > r.data.start ? "late" : "inside";
          return r.state === "active" && c.now > r.data.start
            ? "missing"
            : "waiting";
        };
        const scoped = assignments.filter(
          (r) =>
            shown.some((x) => x.id === r.parent) &&
            (!filter || r.parent === filter),
        );
        const filtered = scoped.filter(
          (r) => !attendanceFilter || status(r) === attendanceFilter,
        );
        const labels = {
          inside: "İçeride",
          late: "Geç giriş",
          out: "Çıkmış",
          absent: "Gelmedi",
          missing: "Giriş eksik",
          waiting: "Bekleniyor",
        };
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
            <Panel
              title="Canlı giriş ve çıkış"
              description="Durum kutularından kayıtları filtreleyin; ham ve onaylı süreleri ayrı inceleyin."
              extra={
                <label>
                  Puantaj durumu
                  <select
                    value={attendanceFilter}
                    onChange={(e) => setAttendanceFilter(e.target.value)}
                  >
                    <option value="">Tümü</option>
                    {Object.entries(labels).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              }
            >
              <div className="hotel-figures">
                {Object.entries(labels).map(([k, v]) => (
                  <button
                    className="hotel-metric"
                    aria-pressed={attendanceFilter === k}
                    key={k}
                    onClick={() =>
                      setAttendanceFilter(attendanceFilter === k ? "" : k)
                    }
                  >
                    <span>{v}</span>
                    <strong>
                      {scoped.filter((r) => status(r) === k).length}
                    </strong>
                  </button>
                ))}
              </div>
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
                    {hr &&
                      d?.rawOut &&
                      h.state === "approved" &&
                      !list("evaluation", a.id).length &&
                      action("evaluateWorker", a, "Çalışanı değerlendir")}
                    {lead && (
                      <button className="quiet" onClick={() => contact(a)}>
                        Çalışana mesaj
                      </button>
                    )}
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
          <Panel title="İtiraz ve istisnalar" description="İşlem bekleyen ve yetki kapsamınıza giren kayıtlar.">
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
        return <Earnings revision={c.now} />;
      case "payroll":
        return (
          <>
            {finance && <FinanceBrief c={c} navigate={go} />}
            {finance && (
              <Panel title="Dönemler" description="Hazırlık, kontrol ve onay durumuna göre örnek bordro dönemlerini inceleyin.">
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
            <Panel
              title="Bordro satırları"
              extra={
                <div className="career-actions">
                  <label>
                    Durum
                    <select
                      value={financeStatus}
                      onChange={(e) => setFinanceStatus(e.target.value)}
                    >
                      <option value="">Tümü</option>
                      {[...new Set(payments.map((r) => r.state))].map((k) => (
                        <option key={k} value={k}>
                          {states[k] ?? k}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Departman
                    <select
                      value={financeDept}
                      onChange={(e) => setFinanceDept(e.target.value)}
                    >
                      <option value="">Tümü</option>
                      {c.depts.map((r: Obj) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              }
            >
              {!c.estimates.length && no(payments)}
              {c.estimates.map((e: Obj) => (
                <Line
                  key={e.id}
                  name={e.title + " · " + money(e.amount)}
                  info={at(e.start) + " · Kesintiler öncesi"}
                  state="estimate"
                />
              ))}
              {payments
                .filter(
                  (r) =>
                    (!financeStatus || r.state === financeStatus) &&
                    (!financeDept || r.dept === financeDept),
                )
                .map((p) => {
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
            <Panel title="Ödeme grupları" description="Ödeme hazırlığı, iki yetkili onayı ve örnek banka sonuçları.">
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
            <Panel title="Ödeme satırları" description="Yalnız yetkili tesisin mevcut örnek mutabakat kayıtları.">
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
        if (role === "platform")
          return (
            <PlatformOverview
              revision={platformRevision}
              openCompany={
                !access?.preview
                  ? () => act("openSite", {}, "Şirket ve tesis oluştur")
                  : undefined
              }
              tier={(r) =>
                act(
                  "platformTier",
                  { id: r.id, data: r },
                  "Pilot paketi değiştir",
                )
              }
              review={(r) =>
                act(
                  "platformReview",
                  { id: r.id, data: r },
                  "Pilot başvurusunu incele",
                )
              }
              bulletin={(sites) =>
                act("platformBulletin", { data: { sites } }, "Sistem duyurusu")
              }
            />
          );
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
            <Panel title="Denetim izi" description="Yetki kapsamındaki işlemlerin kim, ne zaman ve hangi kayıt üzerinde gerçekleştirildiğini inceleyin.">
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
  const hotelShell = ["hr", "lead", "admin", "prepare", "approve"].includes(
    role,
  );
  const navGroups = hotelShell
    ? hotelNavigation(navigation)
    : [{ title: worker ? "ÇALIŞAN" : "PLATFORM", pages: navigation }];
  const activeSection = navGroups.find((group) => group.pages.includes(page))?.title ?? roles[role];
  const navigationView = (mobile: boolean) => (
    <nav
      className={mobile ? "drawer-nav" : "desktop-nav"}
      aria-label="Çalışma alanı"
    >
      <header>
        <Logo />
        {mobile && (
          <button
            className="mobile icon"
            aria-label="Menüyü kapat"
            onClick={closeMenu}
          >
            <X />
          </button>
        )}
      </header>
      <div className="tenant">
        <Building2 />
        <div>
          <small className="tenant-kicker"><span aria-hidden="true" /> Aktif çalışma alanı</small>
          <strong>{c.site.name}</strong>
          <small>{c.site.policy.brand} · {roles[role]}</small>
        </div>
      </div>
      <div className="nav-groups">
        {navGroups.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <small className="caption">{group.title}</small>
            {group.pages.map((p: string) => {
              const Icon = icons[p];
              return (
                <button
                  key={p}
                  aria-current={page === p ? "page" : undefined}
                  onClick={() => go(p)}
                >
                  <Icon aria-hidden="true" />
                  {pages[p]}
                  {p === "messages" && messageCount > 0 && (
                    <b>{messageCount}</b>
                  )}
                  {p === "applications" && pending.length > 0 && (
                    <b>{pending.length}</b>
                  )}
                </button>
              );
            })}
          </section>
        ))}
      </div>
      <footer className="nav-footer">
        {c.other.some((x: Obj) => x.slug !== c.site.slug || x.role !== role) && (
          <small className="nav-footer-label">Diğer yetkili tesis ve roller</small>
        )}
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
          <span className="nav-session-dot" aria-hidden="true" />
          {access.preview ? "Önizleme" : "Yerel pilot"} · Test verisi
        </small>
        <button onClick={logout}>
          <LogOut />
          Çıkış yap
        </button>
      </footer>
    </nav>
  );
  return (
    <div
      className={
        "shell " + (worker ? "worker" : hotelShell ? "hotel-shell" : "")
      }
    >
      <a className="skip" href="#main-content">
        İçeriğe geç
      </a>
      {navigationView(false)}
      {menu && <NavDrawer close={closeMenu}>{navigationView(true)}</NavDrawer>}
      <main id="main-content" tabIndex={-1}>
        <header className="top">
          <button
            className="mobile icon"
            aria-label="Menü"
            id="mobile-menu-trigger"
            aria-haspopup="dialog"
            aria-expanded={menu}
            aria-controls={menu ? "mobile-navigation" : undefined}
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
          <div className="top-context">
            <Building2 aria-hidden="true" />
            <div><small>Çalışma alanı</small><span>{c.site.name}</span></div>
          </div>
          <div className="spacer" />
          <span className={"connection-state " + (offline ? "is-offline" : "is-online")}>
            <span aria-hidden="true" />{offline ? "Bağlantı yok" : "Ağ açık"}
          </span>
          <button aria-label="Yenile" className="icon top-refresh" onClick={load}>
            <RefreshCw />
          </button>
          <div className="top-profile">
            <i aria-hidden="true">{u.name.slice(0, 1).toLocaleUpperCase("tr")}</i>
            <div><strong>{u.name}</strong><small>{roles[role]}</small></div>
          </div>
        </header>
        <div className="inner" data-workspace-page={page}>
          {c.bulletins?.map((b: Obj) => (
            <p className="test" key={b.id}>
              Sistem duyurusu: {b.body}
            </p>
          ))}
          {access.preview && (
            <p className="test">
              Korumalı önizleme · Yalnızca sentetik test verisi kullanın.
            </p>
          )}
          <header className="heading">
            <div className="heading-copy">
              <div className="page-context">
                <small>{activeSection}</small><span aria-hidden="true">/</span><small>{roles[role]}</small>
              </div>
              <h1 id="page-heading" tabIndex={-1}>{headline}</h1>
              <p>{worker && page === "home" ? "Yaklaşan vardiyalarınızı, başvurularınızı ve kazançlarınızı bir arada görün." : pageGuide[page]}</p>
              <div className="page-date"><CalendarDays aria-hidden="true" /><small>{at(c.now, "d LLLL yyyy, cccc")} · {c.site.zone}</small></div>
            </div>
            {(hr || lead) && ["home", "shifts"].includes(page) && (
              <button
                disabled={offline}
                onClick={() => act("request", {}, "Yeni personel ilanı")}
              >
                <Plus />
                Yeni ilan
              </button>
            )}
            {prepare &&
              page === "payroll" &&
              action("period", {}, "Dönem oluştur", {}, true)}
            {worker && qrEligible(upcoming) && (
              <button
                className={page !== "home" ? "" : "desktop"}
                onClick={() => scan()}
              >
                <QrCode />
                QR okut
              </button>
            )}
          </header>
          {finance || page === "earnings" ? (
            <p className="test">Test bankası · Para transferi yapılmaz.</p>
          ) : null}
          {offline && (
            <p role="status" className="test">
              Bağlantı yok. Görünen bilgiler son yüklemeye aittir; yeni işlemler
              onaylanmaz.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="workspace-content">{content()}</div>
        </div>
      </main>
      {worker && (
        <div
          className="dock"
          role="navigation"
          aria-label="Çalışan kısayolları"
        >
          {["home", "jobs", "mine", "earnings", "profile"].map((p) => {
            const Icon = icons[p] ?? QrCode;
            return (
              <button
                key={p}
                aria-current={page === p ? "page" : undefined}
                onClick={() => go(p)}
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
        <output role="status" aria-live="polite">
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
