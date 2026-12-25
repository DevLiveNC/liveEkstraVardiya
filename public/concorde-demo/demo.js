import { landingStatus, landingView } from "./landing-view.js";
import {
  hrTabs,
  managerCounts,
  managerNavigation,
  managerOverview,
  managerMatches,
  managerFilters,
  managerAttendance,
} from "./manager-view.js";
const root = document.querySelector("#workspace");
const paths = {
  landing: "/concorde-demo/",
  candidate: "/concorde-demo/aday/",
  manager: "/concorde-demo/yonetim/",
};
const roles = [
  "Banket servis görevlisi",
  "Mutfak destek görevlisi",
  "Kat hizmetleri görevlisi",
  "Etkinlik kurulum görevlisi",
];
const rates = [135, 140, 130, 145];
const slots = [
  "Örnek gün 1 · 14.00–20.00",
  "Örnek gün 2 · 09.00–15.00",
  "Örnek gün 3 · 17.00–23.00",
];
const statuses = [
  "Yayında",
  "Yeni başvuru",
  "İK inceledi",
  "Teklif gönderildi",
  "Teklif kabul edildi",
  "Giriş kaydedildi",
  "Çıkış kaydedildi",
  "Bordro hesaplandı",
];
const lira = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  maximumFractionDigits: 0,
});
const format = (where) =>
  Object.keys(paths).find(
    (id) => paths[id].replace(/\/$/, "") === where.replace(/\/$/, ""),
  ) ?? "landing";
const escape = (raw) =>
  String(raw ?? "").replace(
    /[&<>"']/g,
    (x) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
let state,
  route = format(location.pathname),
  pane = "overview",
  wanted = null,
  busy = false,
  err = "",
  message = "",
  receipt = {},
  filtering = "",
  copiedCode = "",
  candidateLoginName = "",
  profileDraft = {},
  managerFilter = { query: "", slot: "", status: "" };
const info = { hr: ["demo.hr", "ORNEK-IK"], gate: ["demo.kapi", "ORNEK-KAPI"] };
const links = (name, label, primary = false) =>
  `<a class="btn ${primary ? "" : "alt"}" href="${paths[name]}" data-route="${name}">${label}</a>`;
const button = (action, label, id, alt = false) =>
  `<button type="button" class="btn ${alt ? "alt" : ""}" data-action="${action}"${id ? ` data-id="${id}"` : ""}>${label}</button>`;
const actions = (...buttons) =>
  `<div class="actions">${buttons.join("")}</div>`;
const cards = (list, contents) =>
  list.length
    ? `<div class="cards">${list.map((j) => `<article class="card demo-shift-card" data-phase="${j.phase}" data-closed="${Boolean(j.closed)}"><div class="shift-card-top"><small class="card-kicker">ÖRNEK VARDİYA · ${String(j.id).padStart(2, "0")}</small><span class="tag shift-card-status">${j.closed ? "Kapalı" : statuses[j.phase]}</span></div><h3>${roles[j.role]}</h3><div class="tags"><span class="tag">${slots[j.slot]}</span><span class="tag">Bafra</span></div><dl class="shift-card-details"><div><dt>Kontenjan</dt><dd>${j.seats} kişi</dd></div><div><dt>Saatlik örnek ücret</dt><dd>${lira.format(rates[j.role])}/saat</dd></div></dl>${contents(j)}</article>`).join("")}</div>`
    : `<p class="empty">Bu bölümde henüz gösterilecek örnek kayıt yok.</p>`;
const roleSection = (title, items, render) =>
  `<section class="demo-role-section"><div class="demo-role-section-heading"><h3>${title}</h3><span>${items.length} örnek kayıt</span></div>${cards(items, render)}</section>`;
const options = (values) =>
  values.map((value, i) => `<option value="${i}">${value}</option>`).join("");
const heading = (head, sub) =>
  `<p class="card-kicker">LIVE STAFF · CONCORDE BAFRA</p><h2 tabindex="-1" id="stage-heading">${head}</h2><p class="support">${sub}</p>`;
const announce = () =>
  `<p id="feedback" aria-live="${err ? "assertive" : "polite"}" data-error="${Boolean(err)}">${escape(err || message)}</p>`;
const roleName = () =>
  ({ candidate: "Aday", hr: "İK", gate: "Kapı" })[state.actor] ?? "Misafir";
const profileFields = {
  department: [
    "Örnek departman tercihi",
    {
      banket: "Banket ve servis",
      mutfak: "Mutfak",
      kat: "Kat hizmetleri",
      etkinlik: "Etkinlik ekibi",
    },
  ],
  experience: [
    "Temsili deneyim",
    {
      baslangic: "Başlangıç",
      "bir-sezon": "Bir sezon",
      "iki-sezon": "İki sezon veya üzeri",
    },
  ],
  availability: [
    "Örnek vardiya uygunluğu",
    { gunduz: "Gündüz", aksam: "Akşam", esnek: "Esnek" },
  ],
};
const profileSummary = () =>
  state.profile
    ? `<p class="meta">Örnek profil: ${Object.entries(profileFields)
        .map(([field, [, labels]]) => escape(labels[state.profile[field]]))
        .join(" · ")}</p>`
    : "";
const profile = () =>
  state.profile
    ? `<section class="candidate-profile profile-ready" aria-label="Örnek profil"><div><p class="card-kicker">PROFİL DURUMU</p><h3>Örnek profil hazır</h3>${profileSummary()}</div>${wanted ? button("returnListing", "Seçtiğin ilana dön", null, true) : ""}</section>`
    : `<form class="form-pane candidate-profile" id="candidate-profile" data-form="profile"><p class="card-kicker">ADIM 02 / 03 · PROFİL</p><h3>Başvurudan önce örnek profil</h3><p class="meta">Yalnız kurgusal seçeneklerden üçünü seçin. Ad, iletişim bilgisi veya belge istenmez.</p><div class="fields">
    ${Object.entries(profileFields)
      .map(
        ([field, [label, values]]) =>
          `<label>${label}<select name="${field}" required><option value="">Seçin</option>${Object.entries(
            values,
          )
            .map(
              ([key, text]) =>
                `<option value="${key}"${profileDraft[field] === key ? " selected" : ""}>${text}</option>`,
            )
            .join("")}</select></label>`,
      )
      .join("")}</div>
    <div class="actions"><button type="submit" class="btn">Örnek profili kaydet</button></div></form>`;
const curr = () => state.jobs.filter((r) => !r.closed);
function candidateLogin() {
  const job = state.jobs.find((j) => j.id === wanted && !j.closed);
  return `${heading("Aday girişi", "Güvenli örnek oda · gerçek kişisel bilgi girmeyin.")}${announce()}
  <div class="candidate-entry">
    <aside class="candidate-entry-info">
      <p class="card-kicker">ADAY DENEYİMİ</p><h3>İlk vardiyana üç adım.</h3>
      <ol class="candidate-steps"><li aria-current="step"><strong>01</strong><span>Örnek hesap</span></li><li><strong>02</strong><span>Örnek profil</span></li><li><strong>03</strong><span>İlan ve başvuru</span></li></ol>
      ${job ? `<div class="candidate-intent"><p class="card-kicker">SEÇTİĞİN İLAN</p><h3>${escape(roles[job.role])}</h3><p>${escape(slots[job.slot])} · Bafra</p><p><strong>${lira.format(rates[job.role])}/saat</strong> · ${job.seats} kontenjan</p><p class="meta">Girişten sonra bu ilandan devam edeceksin. Otomatik başvuru yapılmaz.</p></div>` : wanted ? '<p class="meta">Bu örnek ilan artık açık değil. Giriş yaptıktan sonra diğer ilanları inceleyebilirsin.</p>' : ""}
      ${links("landing", "Açık ilanlara dön")}
    </aside>
    <div class="candidate-entry-forms">
      ${!state.registered ? `<section class="form-pane candidate-register"><p class="card-kicker">YENİ ADAY</p><h3>Örnek hesabınızı oluşturun</h3><p class="meta">Bu tarayıcıya özel kullanıcı adı ve kod sunucu tarafından oluşturulur. E-posta, telefon veya kimlik bilgisi gerekmez.</p>${actions(button("register", "Örnek aday hesabı oluştur"))}</section>` : '<p class="meta">Bu örnek odada bir aday hesabı zaten bulunuyor. Önceden verilen kullanıcı adı ve kod ile devam edin.</p>'}
      <form class="form-pane candidate-signin" data-form="candidateLogin"><p class="card-kicker">MEVCUT HESAP</p><h3>Örnek aday hesabıyla giriş</h3><div class="fields">
        <label>Örnek kullanıcı adı<input name="login" required autocomplete="off" placeholder="aday-000000" pattern="aday-[0-9a-f]{6}" maxlength="11" value="${escape(candidateLoginName)}"></label>
        <label>Örnek aday kodu<input type="password" name="code" required autocomplete="off" placeholder="TEST-…" maxlength="17"></label></div>
        <div class="actions"><button type="submit" class="btn">Aday girişi yap</button></div>
        <p class="meta">Örnek hesap kodları yalnız bu tarayıcı odasında geçerlidir.</p></form>
    </div>
  </div>`;
}
function candidate() {
  if (state.actor !== "candidate") return candidateLogin();
  const job = state.jobs.find((j) => j.id === wanted);
  const marked = state.jobs.filter((j) => j.phase > 0);
  const cardAction = (j) =>
    j.phase === 0
      ? j.closed
        ? '<p class="meta">Bu ilan başvuruya kapalı.</p>'
        : actions(button("apply", "Başvur", j.id))
      : j.phase === 3
        ? actions(button("accept", "Teklifi kabul et", j.id))
        : j.phase === 4 || j.phase === 5
          ? `<form class="gate-form" data-form="${j.phase === 4 ? "in" : "out"}" data-id="${j.id}"><label>Kapı test kodu<input name="code" value="${escape(copiedCode)}" required autocomplete="off" maxlength="48" placeholder="BAFRA-…"></label><div class="actions"><button type="submit" class="btn">${j.phase === 4 ? "Girişi kaydet" : "Çıkışı kaydet"}</button></div></form>`
          : "";
  return `${heading("Aday çalışma alanı", "Örnek hesabınızla profil, başvuru, teklif ve test yoklamasını yönetebilirsiniz.")}${announce()}
 ${receipt.login && receipt.code ? `<aside class="form-pane"><h3>Örnek aday hesabınızı saklayın</h3><p>Kullanıcı: <code>${escape(receipt.login)}</code> · Kod: <code>${escape(receipt.code)}</code></p><p>Yalnız bu tarayıcıya ait demo şifresidir. Çıkış sonrası tekrar girişte kullanılır.</p></aside>` : ""}
 <div class="actor-line candidate-account"><div><p class="card-kicker">ÖRNEK ADAY HESABI</p><strong>${escape(state.display)}</strong></div>${button("logout", "Çıkış yap", null, true)}</div>
 <div class="candidate-metrics" aria-label="Örnek başvuru özeti"><div><strong>${marked.length}</strong><span>Başvuru</span></div><div><strong>${marked.filter((j) => j.phase === 3).length}</strong><span>Bekleyen teklif</span></div><div><strong>${marked.filter((j) => j.phase >= 4).length}</strong><span>Kabul edilen</span></div></div>
 ${profile()}
 ${err && !state.profile && job ? actions(button("completeProfile", "Örnek profili tamamla", null, true)) : ""}
 ${job ? `<section class="candidate-selected" aria-labelledby="selected-listing-title"><h3 id="selected-listing-title" tabindex="-1">Seçtiğiniz örnek vardiya</h3>${cards([job], cardAction)}</section>` : wanted ? '<p class="empty">Seçtiğiniz ilan artık bu örnek odada bulunmuyor. Diğer ilanları inceleyebilirsiniz.</p>' : ""}
 ${roleSection(
   "Başvurularım ve tekliflerim", marked.filter((j) => j.id !== wanted), cardAction,
 )}
 ${roleSection(
   "Başvuruya açık diğer ilanlar", curr().filter((j) => j.phase === 0 && j.id !== wanted), cardAction,
 )}`;
}
function managerLogin() {
  return `${heading("Tesis yönetimi girişi", "Bu giriş yalnız bu tarayıcının örnek test alanına açılır. Korumalı pilot veya gerçek tesise erişim sağlamaz.")}${announce()}
 <div class="demo-manager-accounts">${Object.entries(info)
   .map(
     ([role, [login, code]]) =>
       `<article class="card"><span class="demo-account-role">${role === "hr" ? "İNSAN KAYNAKLARI" : "KAPI YOKLAMASI"}</span><p class="card-kicker">HAZIR DENEYİM HESABI</p><h3>${role === "hr" ? "Test Yetkilisi" : "Test Kapı Görevlisi"}</h3><p>${role === "hr" ? "Örnek ilan, başvuru, teklif ve bordro akışını yönetin." : "Adayların geçici giriş ve çıkış kodlarını oluşturun."}</p><dl class="demo-account-credential"><div><dt>Hesap:</dt><dd><code>${login}</code></dd></div><div><dt>Demo kodu:</dt><dd><code>${code}</code></dd></div></dl>${actions(button(role + "Login", role === "hr" ? "İK hesabını kullan" : "Kapı hesabını kullan", null, role !== "hr"))}</article>`,
   )
   .join("")}</div>
 <form class="form-pane" data-form="managerLogin"><h3>Örnek tesis hesabıyla giriş</h3><div class="fields two">
 <label>Demo kullanıcı adı<input name="login" required autocomplete="off" maxlength="18"></label>
 <label>Demo kodu<input type="password" name="code" required autocomplete="off" maxlength="18"></label></div>
 <div class="actions"><button class="btn" type="submit">Tesis hesabına giriş yap</button></div></form>`;
}
function management() {
  if (state.actor !== "hr" && state.actor !== "gate") return managerLogin();
  const gate = state.actor === "gate",
    title = gate ? "Vardiya ve yoklama" : (hrTabs[pane] ?? hrTabs.overview);
  let section = "";
  const matches = (jobs) => managerMatches(jobs, managerFilter, roles, slots);
  const filterForm = (jobs) =>
    managerFilters({
      filter: managerFilter,
      pane,
      slots,
      statuses,
      escape,
      count: jobs.length,
    });
  if (gate) {
    section = `<section class="gate-brief"><p class="card-kicker">KAPI OPERASYONU · TEST ALANI</p><h3>Geçici istasyon kodları</h3><p class="support">Yoğunluk senaryosu: 17.00–17.15 · 120 temsili çalışan · 2 QR noktası. Gerçek kamera veya fiziksel cihaz bağlantısı kullanılmaz.</p></section>
   ${receipt.code && receipt.image && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(receipt.image) ? `<aside class="form-pane gate-qr-receipt"><img width="260" height="260" alt="İstasyon ${receipt.station} için örnek kapı QR kodu" src="${receipt.image}"><div><p class="card-kicker">İSTASYON ${receipt.station} · GEÇİCİ KOD</p><h3>Örnek yoklama kodu hazır</h3><p>Kod: <code>${escape(receipt.code)}</code> · Geçici kod</p>${actions(button("copyCode", "Kodu aday ekranına taşı"))}</div></aside>` : ""}
   ${cards(
     state.jobs.filter((j) => [4, 5].includes(j.phase)),
     (j) =>
       actions(
         button("issue1", "1. istasyon QR", j.id),
         button("issue2", "2. istasyon QR", j.id, true),
       ),
   )}
   <p class="meta">Aynı tarayıcı odasında aday hesabınıza geçip kodu girin. Fiziksel kamera veya ikinci cihaz bağlantısı bu sürümde yoktur.</p>`;
  } else if (pane === "recruit") {
    const jobs = matches(state.jobs);
    section = `<form class="form-pane" data-form="publish"><h3>Yeni örnek ilan</h3><div class="fields">
    <label>Görev<select name="role">${options(roles)}</select></label>
    <label>Vardiya<select name="slot">${options(slots)}</select></label>
    <label>Kontenjan<select name="seats">${[1, 2, 3, 4, 5, 6, 8, 10].map((i) => `<option>${i}</option>`).join("")}</select></label></div>
    <div class="actions"><button type="submit" class="btn">İlanı demo içinde yayımla</button></div></form>
    ${filterForm(jobs)}${cards(jobs, (j) => (!j.closed && j.phase === 0 ? actions(button("close", "İlanı kapat", j.id, true)) : ""))}`;
  } else if (pane === "applications") {
    const jobs = matches(state.jobs.filter((j) => j.phase >= 1));
    section =
      filterForm(jobs) +
      cards(
        jobs,
        (j) =>
          profileSummary() +
          (j.phase === 1
            ? actions(button("review", "Başvuruyu incele", j.id))
            : j.phase === 2
              ? actions(button("offer", "Teklif gönder", j.id))
              : ""),
      );
  } else if (pane === "shifts") {
    const jobs = matches(state.jobs);
    section = `<p class="support">Tesisin bütün örnek vardiyaları. Yeni ilan oluşturmak veya açık bir ilanı kapatmak için İlan yönetimi bölümüne geçin.</p>${filterForm(jobs)}${cards(jobs, (j) => `<p class="meta">${j.phase >= 4 ? "Aday teklifi kabul etti." : "Teyitli örnek aday henüz yok."}</p>`)}`;
  } else if (pane === "attendance") {
    const jobs = matches(state.jobs.filter((j) => j.phase >= 4));
    section =
      filterForm(jobs) +
      managerAttendance({ state, jobs, cards, escape, statuses });
  } else if (pane === "pay") {
    section = `<p class="support">Altı saat × örnek ücret. Gerçek bordro veya ödeme oluşturulmaz.</p>${cards(
      state.jobs.filter((j) => j.phase >= 6),
      (j) =>
        j.phase === 6
          ? actions(button("calculate", "Örnek bordroyu hesapla", j.id))
          : `<p><strong>Örnek tutar: ${lira.format(rates[j.role] * 6)}</strong> · Transfer yapılmadı.</p>`,
    )}`;
  } else {
    section = managerOverview({
      state,
      roles,
      slots,
      statuses,
      rates,
      lira,
      escape,
    });
  }
  return `<div class="demo-manager-heading">${heading(title, escape(state.display) + " · " + roleName() + " test alanı")}${announce()}
    <div class="actor-line">${button("logout", "Hesap değiştir", null, true)}${links("candidate", "Aday alanına git")}</div></div>
    ${gate ? `<div class="demo-gate-workspace">${section}</div>` : `<div class="demo-manager-shell">${managerNavigation(pane, managerCounts(state.jobs))}<div class="demo-manager-main">${section}</div></div>`}`;
}
let filterRole = "",
  filterSlot = "",
  sortOrder = "shift",
  flow = "candidate",
  flowStep = 0;
let landingMotionPending = false;
let loadingState = false;
function syncShell() {
  const landing = route === "landing";
  document.body.classList.toggle("landing-shell", landing);
  document.body.dataset.demoRoute = route;
  document.body.classList.toggle(
    "manager-active",
    route === "manager" &&
      Boolean(state && ["hr", "gate"].includes(state.actor)),
  );
  document.querySelectorAll("[data-landing]").forEach((node) => {
    node.hidden = !landing;
  });
  document.querySelectorAll("[data-inner]").forEach((node) => {
    node.hidden = landing;
  });
  if (
    landing &&
    !landingMotionPending &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    landingMotionPending = true;
    void import("./landing-motion.js")
      .then(({ startLandingMotion }) => startLandingMotion())
      .catch(() => {
        // A missing cosmetic bundle must not break browsing or role navigation.
        document
          .querySelector(".ls-hero")
          ?.setAttribute("data-motion", "unavailable");
      });
  }
}
function render(focus = false) {
  syncShell();
  document
    .querySelectorAll(".mast [data-route]")
    .forEach((a) =>
      a.dataset.route === route
        ? a.setAttribute("aria-current", "page")
        : a.removeAttribute("aria-current"),
    );
  root.classList.toggle("single", true);
  const title = {
    landing: "Açık örnek ilanlar",
    candidate: "Aday girişi",
    manager: "Tesis yönetimi",
  }[route];
  document.title = title + " · Concorde Bafra demosu";
  root.innerHTML =
    state && route === "landing"
      ? landingView({
          jobs: curr(),
          filtering,
          filterRole,
          filterSlot,
          sortOrder,
          flow,
          flowStep,
          roles,
          slots,
          rates,
          lira,
          paths,
          escape,
          notice: announce(),
        })
      : route === "landing"
        ? landingStatus({ loading: loadingState, offline: !navigator.onLine, notice: announce() })
      : state
        ? `<section class="stage" aria-labelledby="stage-heading">${route === "candidate" ? candidate() : management()}
  <div class="demo-reset"><button class="btn alt" type="button" data-action="reset">Örnek odayı sıfırla</button></div>
 </section>`
        : `<section class="stage">${heading("Demo yüklenemedi", "Oturum verisine ulaşılamadı. Biraz sonra yeniden deneyin.")}${announce()}${button("retry", "Yeniden dene")}</section>`;
  const quickShifts = document.querySelector("[data-quick-shifts]");
  if (quickShifts) quickShifts.hidden = !state || route !== "landing";
  if (focus) root.querySelector("#stage-heading")?.focus();
}
function navigate(id, hash = "", replace = false) {
  route = id;
  pane = "overview";
  managerFilter = { query: "", slot: "", status: "" };
  err = "";
  message = "";
  if (!receipt.login) receipt = {};
  wanted = Number(/^#ilan-(\d+)$/.exec(hash)?.[1]) || null;
  history[replace ? "replaceState" : "pushState"](null, "", paths[id] + hash);
  render(true);
  window.scrollTo({ top: 0, behavior: "instant" });
}
window.addEventListener("popstate", () =>
  navigate(format(location.pathname), location.hash, true),
);
async function initial() {
  if (loadingState) return;
  const wasRetry = Boolean(err);
  loadingState = true;
  if (route === "landing" && !state) render();
  try {
    const result = await fetch("/concorde-demo-api/state", {
      cache: "no-store",
    });
    if (!result.ok) throw Error("Demo hizmetine ulaşılamadı.");
    state = await result.json();
    err = "";
  } catch (e) {
    err = e.message;
  }
  loadingState = false;
  wanted = Number(/^#ilan-(\d+)$/.exec(location.hash)?.[1]) || null;
  render(wasRetry);
  if (route === "landing" && ["#ilanlar", "#is-alanlari", "#isleyis"].includes(location.hash)) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
}
async function run(action, inputs = {}) {
  if (busy || !state) return;
  busy = true;
  err = "";
  message = "";
  const active = document.activeElement;
  const draftForm = root.querySelector('form[data-form="profile"]');
  if (draftForm) profileDraft = Object.fromEntries(new FormData(draftForm));
  root
    .querySelectorAll("button,input,select")
    .forEach((control) => (control.disabled = true));
  root.setAttribute("aria-busy", "true");
  const feedback = root.querySelector("#feedback");
  if (feedback) feedback.textContent = "İşlem kaydediliyor…";
  try {
    const response = await fetch("/concorde-demo-api/action", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-LiveStaff-Demo": "1" },
      body: JSON.stringify({ action, sequence: state.sequence, ...inputs }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.message || "Örnek işlem kaydedilemedi.");
    state = data;
    receipt = data.receipt ?? {};
    if (action === "reset" || action === "in" || action === "out")
      copiedCode = "";
    if (action === "managerLogin" || action === "reset") {
      pane = "overview";
      managerFilter = { query: "", slot: "", status: "" };
    }
    if (action === "profile") profileDraft = {};
    if (
      action === "candidateLogin" ||
      action === "logout" ||
      action === "reset"
    )
      candidateLoginName = "";
    if (action === "logout" || action === "reset") profileDraft = {};
    if (action === "reset") {
      wanted = null;
      history.replaceState(null, "", paths[route]);
    }
    message = data.receipt?.duplicate
      ? "Bu işlem daha önce kaydedildi."
      : action === "logout"
        ? "Örnek oturum kapatıldı."
        : "Örnek işlem sunucu tarafından kaydedildi.";
  } catch (e) {
    err =
      e.name === "TimeoutError"
        ? "Sunucu onayı alınamadı. Sayfayı yenileyip örnek durumu kontrol edin."
        : e.message;
  } finally {
    root.removeAttribute("aria-busy");
    busy = false;
    render(!err);
    if (err && action === "candidateLogin")
      root.querySelector('input[name="code"]')?.focus();
    if (err && active instanceof HTMLButtonElement && active.dataset.action)
      [...root.querySelectorAll("button")]
        .find(
          (button) =>
            button.dataset.action === active.dataset.action &&
            button.dataset.id === active.dataset.id,
        )
        ?.focus();
  }
}
document.addEventListener("click", (event) => {
  const target =
    event.target instanceof Element
      ? event.target.closest(
          "[data-route],[data-action],[data-pane],[data-role-filter],[data-flow],[data-flow-step]",
        )
      : null;
  if (!target) return;
  if (busy) {
    event.preventDefault();
    return;
  }
  if (target.dataset.route) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    event.preventDefault();
    const id = target.dataset.wanted;
    navigate(target.dataset.route, id ? "#ilan-" + id : "");
    return;
  }
  if (target.dataset.roleFilter !== undefined) {
    filterRole = target.dataset.roleFilter;
    if (target.dataset.filterScroll === "yes") {
      filtering = "";
      filterSlot = "";
    }
    render();
    if (target.dataset.filterScroll === "yes") root.querySelector("#stage-heading")?.focus();
    else [...root.querySelectorAll(".ls-rebuild-facets button")].find((button) => button.dataset.roleFilter === filterRole)?.focus({ preventScroll: true });
    return;
  }
  if (target.dataset.flowStep !== undefined) {
    const step = Number(target.dataset.flowStep);
    if (!Number.isInteger(step) || step < 0 || step > 2) return;
    flowStep = step;
    render();
    root
      .querySelector('[data-flow-step="' + step + '"]')
      ?.focus({ preventScroll: true });
    return;
  }
  if (target.dataset.flow) {
    flow = target.dataset.flow;
    flowStep = 0;
    render();
    root
      .querySelector('[data-flow="' + flow + '"]')
      ?.focus({ preventScroll: true });
    return;
  }
  if (target.dataset.pane) {
    if (state.actor !== "hr" || !Object.hasOwn(hrTabs, target.dataset.pane))
      return;
    if (pane !== target.dataset.pane)
      managerFilter = { query: "", slot: "", status: "" };
    pane = target.dataset.pane;
    receipt = {};
    err = "";
    message = "";
    render(true);
    return;
  }
  const { action, id } = target.dataset;
  if (action === "completeProfile") {
    const fields = [
      ...root.querySelectorAll('form[data-form="profile"] select'),
    ];
    (fields.find((el) => !el.value) || fields[0])?.focus();
    return;
  }
  if (action === "returnListing") {
    root.querySelector("#selected-listing-title")?.focus();
    return;
  }
  if (action === "clearManagerFilters" && state.actor === "hr") {
    managerFilter = { query: "", slot: "", status: "" };
    render(true);
    return;
  }
  if (action === "clearFilters") {
    filtering = "";
    filterRole = "";
    filterSlot = "";
    sortOrder = "shift";
    render(true);
    return;
  }
  if (action === "retry") {
    void initial();
    return;
  }
  if (action === "copyCode") {
    copiedCode = receipt.code;
    message =
      "Kod aday alanındaki yoklama formuna taşındı. Aday hesabıyla giriş yapın.";
    render(true);
    return;
  }
  if (action === "hrLogin" || action === "gateLogin") {
    const [login, code] = info[action === "hrLogin" ? "hr" : "gate"];
    void run("managerLogin", { login, code });
    return;
  }
  if (action === "issue1" || action === "issue2") {
    void run("issue", { id: Number(id), station: Number(action.slice(-1)) });
    return;
  }
  if (
    action === "reset" &&
    !confirm("Bu tarayıcıdaki örnek hesap ve vardiya işlemleri silinsin mi?")
  )
    return;
  void run(action, id ? { id: Number(id) } : {});
});
root.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.dataset.form) return;
  event.preventDefault();
  const kind = form.dataset.form,
    data = new FormData(form);
  if (kind === "search") {
    filtering = String(data.get("query") ?? "")
      .trim()
      .slice(0, 60);
    const slot = String(data.get("slot") ?? "");
    filterSlot = slots.some((_, i) => String(i) === slot) ? slot : "";
    const order = data.get("order");
    sortOrder = order === "pay" || order === "seats" ? order : "shift";
    render(true);
    return;
  }
  if (kind === "managerSearch" && state.actor === "hr") {
    const status = String(data.get("status") ?? "");
    const slot = String(data.get("slot") ?? "");
    managerFilter = {
      query: String(data.get("query") ?? "")
        .trim()
        .slice(0, 60),
      slot: slots.some((_, i) => String(i) === slot) ? slot : "",
      status:
        status === "closed" || statuses.some((_, i) => String(i) === status)
          ? status
          : "",
    };
    render(true);
    return;
  }
  if (kind === "profile") {
    profileDraft = Object.fromEntries(data);
    void run(kind, {
      department: data.get("department"),
      experience: data.get("experience"),
      availability: data.get("availability"),
    });
    return;
  }
  if (kind === "publish") {
    void run(kind, {
      role: Number(data.get("role")),
      slot: Number(data.get("slot")),
      seats: Number(data.get("seats")),
    });
    return;
  }
  if (kind === "in" || kind === "out") {
    void run(kind, {
      id: Number(form.dataset.id),
      code: String(data.get("code") ?? "").trim(),
    });
    return;
  }
  if (kind === "candidateLogin")
    candidateLoginName = String(data.get("login") ?? "").trim();
  void run(kind, {
    login: String(data.get("login") ?? "").trim(),
    code: String(data.get("code") ?? "").trim(),
  });
});
syncShell();
void initial();
