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
  copiedCode = "";
const info = { hr: ["demo.hr", "ORNEK-IK"], gate: ["demo.kapi", "ORNEK-KAPI"] };
const links = (name, label, primary = false) =>
  `<a class="btn ${primary ? "" : "alt"}" href="${paths[name]}" data-route="${name}">${label}</a>`;
const button = (action, label, id, alt = false) =>
  `<button type="button" class="btn ${alt ? "alt" : ""}" data-action="${action}"${id ? ` data-id="${id}"` : ""}>${label}</button>`;
const actions = (...buttons) =>
  `<div class="actions">${buttons.join("")}</div>`;
const cards = (list, contents) =>
  list.length
    ? `<div class="cards">${list.map((j) => `<article class="card"><small class="card-kicker">ÖRNEK VARDİYA · ${String(j.id).padStart(2, "0")}</small><h3>${roles[j.role]}</h3><div class="tags"><span class="tag">${slots[j.slot]}</span><span class="tag">${j.closed ? "Kapalı" : statuses[j.phase]}</span></div><p>Bafra · ${j.seats} kontenjan · ${lira.format(rates[j.role])}/saat</p>${contents(j)}</article>`).join("")}</div>`
    : `<p class="empty">Bu bölümde henüz gösterilecek örnek kayıt yok.</p>`;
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
const profileSummary = (data = state.profile) =>
  data && data.department
    ? `<p class="meta">Örnek profil: ${Object.entries(profileFields)
        .map(([field, [, labels]]) => escape(labels[data[field]]))
        .join(" · ")}</p>`
    : "";
const hrApplications = () =>
  state.field ? state.applications : state.jobs.filter((j) => j.phase >= 1);
const managed = (j, action, label) =>
  state.field
    ? `<button type="button" class="btn" data-action="${action}" data-id="${j.id}" data-application="${escape(j.application)}">${label}</button>`
    : button(action, label, j.id);
let stopCamera,
  cameraGeneration = 0;
function closeCamera() {
  cameraGeneration++;
  stopCamera?.();
  stopCamera = undefined;
}
const profile = () =>
  state.profile
    ? '<p><span class="tag">Örnek profil hazır</span></p>' + profileSummary()
    : `<form class="form-pane" data-form="profile"><h3>Başvurudan önce örnek profil</h3><p class="meta">Yalnız kurgusal seçeneklerden üçünü seçin. Ad, iletişim bilgisi veya belge istenmez.</p><div class="fields">
    ${Object.entries(profileFields)
      .map(
        ([field, [label, values]]) =>
          `<label>${label}<select name="${field}" required><option value="">Seçin</option>${Object.entries(
            values,
          )
            .map(([key, text]) => `<option value="${key}">${text}</option>`)
            .join("")}</select></label>`,
      )
      .join("")}</div>
    <div class="actions"><button type="submit" class="btn">Örnek profili kaydet</button></div></form>`;
const curr = () => state.jobs.filter((r) => !r.closed);
function publicLanding() {
  const list = curr().filter(
    (j) =>
      !filtering || roles[j.role].toLocaleLowerCase("tr").includes(filtering),
  );
  return `${heading("Açık vardiya ilanları", "İlanlara giriş yapmadan bakabilirsiniz. Başvuru, yalnız örnek aday hesabınızla açılır.")}${announce()}
 ${actions(links("candidate", "Aday hesabını aç", true), links("manager", "Tesis yönetimine git"))}
 <form class="search" data-form="search"><label>Göreve göre ara<input type="search" name="query" maxlength="60" value="${escape(filtering)}" placeholder="Örn. banket veya mutfak"></label><button class="btn alt" type="submit">İlanları ara</button></form>
 ${cards(list, (j) => actions(`<a class="btn alt" href="${paths.candidate}#ilan-${j.id}" data-route="candidate" data-wanted="${j.id}">İlanı incele ve başvur</a>`))}`;
}
function candidateLogin() {
  return `${heading(
    "Aday girişi",
    state.field
      ? "Bu ayrık saha ortamında örnek aday hesabı açabilir veya oluşturduğunuz kodu diğer test cihazınızda kullanabilirsiniz."
      : "Bu tarayıcı için örnek aday hesabı oluşturun veya mevcut örnek hesapla giriş yapın.",
  )}${announce()}
 ${!state.registered ? actions(button("register", "Örnek aday hesabı oluştur")) : ""}
 <form class="form-pane" data-form="candidateLogin"><h3>Örnek aday hesabıyla giriş</h3><div class="fields two">
 <label>Örnek kullanıcı adı<input name="login" required autocomplete="off" placeholder="aday-000000" pattern="aday-[0-9a-f]{${state.field ? 12 : 6}}" maxlength="${state.field ? 17 : 11}"></label>
 <label>Örnek aday kodu<input type="password" name="code" required autocomplete="off" placeholder="TEST-…" maxlength="${state.field ? 21 : 17}"></label></div>
 <div class="actions"><button type="submit" class="btn">Aday girişi yap</button></div></form>`;
}
function candidate() {
  if (state.actor !== "candidate") return candidateLogin();
  const job = state.jobs.find((j) => j.id === wanted);
  const marked = state.jobs.filter((j) => j.phase > 0);
  const cardAction = (j) =>
    j.phase === 0
      ? actions(button("apply", "Başvur", j.id))
      : j.phase === 3
        ? actions(button("accept", "Teklifi kabul et", j.id))
        : j.phase === 4 || j.phase === 5
          ? `<form class="gate-form" data-form="${j.phase === 4 ? "in" : "out"}" data-id="${j.id}"><label>Kapı test kodu<input name="code" value="${escape(copiedCode)}" required autocomplete="off" maxlength="95" placeholder="BAFRA-…"></label>
          ${state.field ? `<div data-camera-box class="scanner" hidden><video muted playsinline aria-label="QR kamera önizlemesi"></video><p role="status" data-camera-status></p></div>` : ""}
          <div class="actions"><button type="submit" class="btn">${j.phase === 4 ? "Girişi kaydet" : "Çıkışı kaydet"}</button>
          ${state.field ? button("scanCamera", "Kamerayla QR okut", j.id, true) : ""}</div></form>`
          : "";
  return `${heading("Aday çalışma alanı", "Örnek hesabınızla profil, başvuru, teklif ve test yoklamasını yönetebilirsiniz.")}${announce()}
 ${receipt.login && receipt.code ? `<aside class="form-pane"><h3>Örnek aday hesabınızı saklayın</h3><p>Kullanıcı: <code>${escape(receipt.login)}</code> · Kod: <code>${escape(receipt.code)}</code></p><p>${state.field ? "Bu örnek aday kodu başka bir test cihazında da kullanılabilir. Kodu güvenli yerde saklayın." : "Yalnız bu tarayıcıya ait demo şifresidir. Çıkış sonrası tekrar girişte kullanılır."}</p></aside>` : ""}
 <div class="actor-line"><strong>${escape(state.display)}</strong>${button("logout", "Çıkış yap", null, true)}${state.field ? button("refresh", "Durumu yenile", null, true) : ""}</div>
 ${profile()}
 ${job ? `<h3>Seçtiğiniz örnek vardiya</h3>${cards([job], cardAction)}` : ""}
 <h3>Başvurularım ve tekliflerim</h3>${cards(
   marked.filter((j) => j.id !== wanted),
   cardAction,
 )}
 <h3>Başvuruya açık diğer ilanlar</h3>${cards(
   curr().filter((j) => j.phase === 0 && j.id !== wanted),
   cardAction,
 )}`;
}
function managerLogin() {
  if (state.field)
    return `${heading("Tesis yönetimi girişi", "Bu ayrık saha ortamında Test Yetkilisi, İstasyon 1 ve İstasyon 2 için yetkili test hesapları kullanılır. Tesis test kodunu yalnız yetkili ekipten alın.")}${announce()}
    <div class="cards"><article class="card"><small class="card-kicker">İK</small><h3>Test Yetkilisi</h3><p>İlan, başvuru, teklif ve örnek bordro · <code>saha.hr</code></p></article>
    <article class="card"><small class="card-kicker">PERSONEL KAPISI</small><h3>İstasyon 1 ve İstasyon 2</h3><p>Bağımsız QR oturumları · <code>saha.kapi1</code> / <code>saha.kapi2</code></p></article></div>
    <form class="form-pane" data-form="managerLogin"><h3>Yetkili saha hesabıyla giriş</h3><div class="fields two">
    <label>Saha kullanıcı adı<input name="login" required autocomplete="off" maxlength="24"></label>
    <label>Saha test kodu<input type="password" name="code" required autocomplete="off" maxlength="64" pattern="[a-fA-F0-9]{64}"></label></div>
    <div class="actions"><button class="btn" type="submit">Tesis hesabına giriş yap</button></div></form>`;
  return `${heading("Tesis yönetimi girişi", "Bu giriş yalnız bu tarayıcının örnek test alanına açılır. Korumalı pilot veya gerçek tesise erişim sağlamaz.")}${announce()}
 <div class="cards">${Object.entries(info)
   .map(
     ([role, [login, code]]) =>
       `<article class="card"><span class="card-kicker">HAZIR DENEYİM HESABI</span><h3>${role === "hr" ? "Test Yetkilisi" : "Test Kapı Görevlisi"}</h3><p>Hesap: <code>${login}</code><br>Demo kodu: <code>${code}</code></p>${actions(button(role + "Login", role === "hr" ? "İK hesabını kullan" : "Kapı hesabını kullan", null, role !== "hr"))}</article>`,
   )
   .join("")}</div>
 <form class="form-pane" data-form="managerLogin"><h3>Örnek tesis hesabıyla giriş</h3><div class="fields two">
 <label>Demo kullanıcı adı<input name="login" required autocomplete="off" maxlength="18"></label>
 <label>Demo kodu<input type="password" name="code" required autocomplete="off" maxlength="18"></label></div>
 <div class="actions"><button class="btn" type="submit">Tesis hesabına giriş yap</button></div></form>`;
}
const hrTabs = {
  overview: "Genel bakış",
  recruit: "İlan yönetimi",
  applications: "Başvurular",
  pay: "Örnek bordro",
};
function management() {
  if (state.actor !== "hr" && state.actor !== "gate") return managerLogin();
  const gate = state.actor === "gate",
    title = gate ? "Vardiya ve yoklama" : (hrTabs[pane] ?? hrTabs.overview);
  let section = "";
  if (gate && state.field) {
    section = `<p class="support">17.00–17.15 · hedef 120 temsili çalışan · 2 QR noktası. Açık istasyon: <strong>${state.station}</strong>.</p>
      ${receipt.image && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(receipt.image) ? `<div class="form-pane"><img width="260" height="260" alt="İstasyon ${receipt.station} için saha QR kodu" src="${receipt.image}"><p>Kamera çalışmıyorsa: <code>${escape(receipt.code)}</code></p><p class="meta">Bu kısa ömürlü kod, ekran açıkken otomatik yenilenir.</p></div>` : ""}
      ${actions(button("issueField", receipt.image ? "İstasyon kodunu yenile" : "İstasyon QR kodunu oluştur"))}`;
  } else if (gate) {
    section = `<p class="support">Yoğunluk senaryosu: 17.00–17.15 · 120 temsili çalışan · 2 QR noktası.</p>
   ${receipt.code && receipt.image && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(receipt.image) ? `<aside class="form-pane"><img width="260" height="260" alt="İstasyon ${receipt.station} için örnek kapı QR kodu" src="${receipt.image}"><p>Kod: <code>${escape(receipt.code)}</code> · Geçici kod</p>${actions(button("copyCode", "Kodu aday ekranına taşı"))}</aside>` : ""}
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
    section = `<form class="form-pane" data-form="publish"><h3>Yeni örnek ilan</h3><div class="fields">
    <label>Görev<select name="role">${options(roles)}</select></label>
    <label>Vardiya<select name="slot">${options(slots)}</select></label>
    <label>Kontenjan<select name="seats">${(state.field ? [1, 2, 4, 8, 16, 24, 40, 60, 90, 120, 160] : [1, 2, 3, 4, 5, 6, 8, 10]).map((i) => `<option>${i}</option>`).join("")}</select></label></div>
    <div class="actions"><button type="submit" class="btn">İlanı demo içinde yayımla</button></div></form>
    ${cards(state.jobs, (j) => (!j.closed && j.phase === 0 ? actions(button("close", "İlanı kapat", j.id, true)) : ""))}`;
  } else if (pane === "applications") {
    section = cards(
      hrApplications(),
      (j) =>
        (state.field
          ? `<p>Örnek aday: <strong>${escape(j.applicant)}</strong></p>`
          : "") +
        profileSummary(state.field ? j : state.profile) +
        (j.phase === 1
          ? actions(managed(j, "review", "Başvuruyu incele"))
          : j.phase === 2
            ? actions(managed(j, "offer", "Teklif gönder"))
            : ""),
    );
  } else if (pane === "pay") {
    section = `<p class="support">Altı saat × örnek ücret. Gerçek bordro veya ödeme oluşturulmaz.</p>${cards(
      hrApplications().filter((j) => j.phase >= 6),
      (j) =>
        (state.field
          ? `<p>Örnek aday: <strong>${escape(j.applicant)}</strong> · Giriş istasyonu: ${j.in_station} · Çıkış istasyonu: ${j.out_station}</p>`
          : "") +
        (j.phase === 6
          ? actions(managed(j, "calculate", "Örnek bordroyu hesapla"))
          : `<p><strong>Örnek tutar: ${lira.format(rates[j.role] * 6)}</strong> · Transfer yapılmadı.</p>`),
    )}`;
  } else {
    section = `<div class="stats"><div class="stat"><strong>${curr().length}</strong><span>Yayındaki örnek ilan</span></div><div class="stat"><strong>${hrApplications().length}</strong><span>Temsili başvuru</span></div><div class="stat"><strong>${hrApplications().filter((j) => j.phase >= 4).length}</strong><span>Kabul edilen teklif</span></div></div><h3>Bir vardiyayı baştan sona dene</h3><ol class="flow"><li>İlanı yayımla</li><li>Aday hesabıyla başvur</li><li>İK olarak incele ve teklif gönder</li><li>Aday olarak kabul et, kapı koduyla giriş ve çıkış yap</li><li>Örnek bordroyu hesapla</li></ol>`;
  }
  return `${heading(title, escape(state.display) + " · " + roleName() + " test alanı")}${announce()}
  <div class="actor-line">${button("logout", "Hesap değiştir", null, true)}${links("candidate", "Aday alanına git")}${state.field ? button("refresh", "Durumu yenile", null, true) : ""}</div>
  ${
    gate
      ? ""
      : `<nav class="demo-tabs" aria-label="İK bölümleri">${Object.entries(
          hrTabs,
        )
          .map(
            ([id, label]) =>
              `<button class="btn alt" type="button" data-pane="${id}" ${pane === id ? 'aria-current="page"' : ""}>${label}</button>`,
          )
          .join("")}</nav>`
  }
  ${section}`;
}
function render(focus = false) {
  closeCamera();
  const fieldFooter = document.querySelector("[data-field-footer]");
  const localFooter = document.querySelector("[data-local-footer]");
  if (fieldFooter) fieldFooter.hidden = !state?.field;
  if (localFooter) localFooter.hidden = Boolean(state?.field);
  const badge = document.querySelector("[data-demo-badge]");
  if (badge && state?.field) badge.textContent = "AYRIK BULUT SAHA TESTİ";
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
  root.innerHTML = state
    ? `<section class="stage" aria-labelledby="stage-heading">${route === "landing" ? publicLanding() : route === "candidate" ? candidate() : management()}
  ${state.field ? "" : '<div class="demo-reset"><button class="btn alt" type="button" data-action="reset">Örnek odayı sıfırla</button></div>'}
 </section>`
    : `<section class="stage">${heading("Demo yüklenemedi", "Oturum verisine ulaşılamadı. Biraz sonra yeniden deneyin.")}${announce()}${button("retry", "Yeniden dene")}</section>`;
  if (focus) root.querySelector("#stage-heading")?.focus();
}
function navigate(id, hash = "", replace = false) {
  route = id;
  pane = "overview";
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
  wanted = Number(/^#ilan-(\d+)$/.exec(location.hash)?.[1]) || null;
  render();
}
async function run(action, inputs = {}) {
  if (busy || !state) return;
  busy = true;
  err = "";
  message = "";
  const active = document.activeElement;
  root
    .querySelectorAll("button,input,select")
    .forEach((control) => (control.disabled = true));
  root.setAttribute("aria-busy", "true");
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
    if (action === "managerLogin" || action === "reset") pane = "overview";
    if (action === "reset") wanted = null;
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
      ? event.target.closest("[data-route],[data-action],[data-pane]")
      : null;
  if (!target) return;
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
  if (target.dataset.pane) {
    pane = target.dataset.pane;
    receipt = {};
    err = "";
    message = "";
    render(true);
    return;
  }
  const { action, id, application } = target.dataset;
  if (action === "refresh") {
    void updateField(false);
    return;
  }
  if (action === "issueField") {
    void run("issue", { station: state.station });
    return;
  }
  if (action === "scanCamera") {
    void activateCamera(target);
    return;
  }
  if (application && id) {
    void run(action, { id: Number(id), application });
    return;
  }
  if (action === "retry") {
    async function activateCamera(trigger) {
      const form = trigger.closest("form"),
        box = form?.querySelector("[data-camera-box]");
      if (!box) return;
      if (stopCamera) {
        closeCamera();
        box.hidden = true;
        trigger.textContent = "Kamerayla QR okut";
        return;
      }
      box.hidden = false;
      const status = box.querySelector("[data-camera-status]");
      status.textContent = "Kamera açılıyor…";
      const requestId = ++cameraGeneration;
      try {
        const { openConcordeCamera } =
          await import("/concorde-demo/field-camera.js");
        const cleanup = await openConcordeCamera(
          box.querySelector("video"),
          (data) => {
            if (requestId !== cameraGeneration) return;
            form.elements.code.value = data;
            closeCamera();
            box.hidden = true;
            trigger.textContent = "Kamerayla QR okut";
            document.querySelector("#feedback").textContent =
              "Kod kamera ile alındı. İşlemi kaydetmeyi onaylayın.";
            form.querySelector('button[type="submit"]').focus();
          },
        );
        if (requestId !== cameraGeneration) {
          cleanup();
          return;
        }
        stopCamera = cleanup;
        status.textContent = "Kamerayı istasyonun QR koduna yöneltin.";
        trigger.textContent = "Kamerayı kapat";
      } catch {
        if (requestId !== cameraGeneration) return;
        status.textContent =
          "Kamera açılamadı. İstasyon ekranındaki test kodunu elle girebilirsiniz.";
      }
    }
    async function updateField(silent = true) {
      if (!state?.field || busy || stopCamera || (silent && document.hidden))
        return;
      if (silent && document.activeElement?.matches("input,select,textarea"))
        return;
      try {
        if (
          state.actor === "gate" &&
          receipt.image &&
          receipt.expires - Date.now() < 9500
        ) {
          await run("issue", { station: state.station });
          return;
        }
        const response = await fetch("/concorde-demo-api/state", {
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        const snapshot = await response.json();
        if (busy) return;
        const { receipt: ignored, ...previous } = state;
        if (JSON.stringify(previous) !== JSON.stringify(snapshot)) {
          state = snapshot;
          render();
        }
        if (!silent) {
          message = "Saha durumu yenilendi.";
          err = "";
          render(true);
        }
      } catch {
        if (!silent) {
          err = "Saha sunucusuna ulaşılamadı. Tekrar deneyin.";
          render(true);
        }
      }
    }
    window.addEventListener("pagehide", closeCamera);
    window.setInterval(() => {
      void updateField();
    }, 8000);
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
      .toLocaleLowerCase("tr");
    render(true);
    return;
  }
  if (kind === "profile") {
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
  void run(kind, {
    login: String(data.get("login") ?? "").trim(),
    code: String(data.get("code") ?? "").trim(),
  });
});
async function activateCamera(trigger) {
  const form = trigger.closest("form"),
    box = form?.querySelector("[data-camera-box]");
  if (!box) return;
  if (stopCamera) {
    closeCamera();
    box.hidden = true;
    trigger.textContent = "Kamerayla QR okut";
    return;
  }
  box.hidden = false;
  const status = box.querySelector("[data-camera-status]");
  status.textContent = "Kamera açılıyor…";
  const requestId = ++cameraGeneration;
  try {
    const { openConcordeCamera } =
      await import("/concorde-demo/field-camera.js");
    const cleanup = await openConcordeCamera(
      box.querySelector("video"),
      (data) => {
        if (requestId !== cameraGeneration) return;
        form.elements.code.value = data;
        closeCamera();
        box.hidden = true;
        trigger.textContent = "Kamerayla QR okut";
        document.querySelector("#feedback").textContent =
          "Kod kamera ile alındı. İşlemi kaydetmeyi onaylayın.";
        form.querySelector('button[type="submit"]').focus();
      },
    );
    if (requestId !== cameraGeneration) {
      cleanup();
      return;
    }
    stopCamera = cleanup;
    status.textContent = "Kamerayı istasyonun QR koduna yöneltin.";
    trigger.textContent = "Kamerayı kapat";
  } catch {
    if (requestId !== cameraGeneration) return;
    status.textContent =
      "Kamera açılamadı. İstasyon ekranındaki test kodunu elle girebilirsiniz.";
  }
}
async function updateField(silent = true) {
  if (!state?.field || busy || stopCamera || (silent && document.hidden))
    return;
  if (silent && document.activeElement?.matches("input,select,textarea"))
    return;
  try {
    if (
      state.actor === "gate" &&
      receipt.image &&
      receipt.expires - Date.now() < 9500
    ) {
      await run("issue", { station: state.station });
      return;
    }
    const response = await fetch("/concorde-demo-api/state", {
      cache: "no-store",
    });
    if (!response.ok) throw Error();
    const snapshot = await response.json();
    if (busy) return;
    const { receipt: ignored, ...previous } = state;
    if (JSON.stringify(previous) !== JSON.stringify(snapshot)) {
      state = snapshot;
      render();
    }
    if (!silent) {
      message = "Saha durumu yenilendi.";
      err = "";
      render(true);
    }
  } catch {
    if (!silent) {
      err = "Saha sunucusuna ulaşılamadı. Tekrar deneyin.";
      render(true);
    }
  }
}
window.addEventListener("pagehide", closeCamera);
window.setInterval(() => {
  void updateField();
}, 8000);
void initial();
