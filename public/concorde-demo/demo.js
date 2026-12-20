const root = document.querySelector("#workspace");
const roles = [
  "Banket servis görevlisi",
  "Mutfak destek görevlisi",
  "Kat hizmetleri görevlisi",
  "Etkinlik kurulum görevlisi",
];
const demoHr = "Test Yetkilisi";
const peak = { start: "17.00", end: "17.15", staff: 120, stations: 2 };
const peakLabel = () => `Yoğunluk senaryosu: ${peak.start}–${peak.end} · ${peak.staff} temsili çalışan · ${peak.stations} QR noktası.`;
const rates = [135, 140, 130, 145];
const slots = [
  "Örnek gün 1 · 14.00–20.00",
  "Örnek gün 2 · 09.00–15.00",
  "Örnek gün 3 · 17.00–23.00",
];
const views = [
  ["overview", "Genel bakış"],
  ["recruit", "İlan yönetimi"],
  ["candidate", "Aday görünümü"],
  ["applications", "Başvurular"],
  ["gate", "Vardiya ve yoklama"],
  ["pay", "Örnek bordro"],
];
const steps = [
  ["recruit", "İK olarak ilan yayımla"],
  ["candidate", "Temsili aday hesabıyla başvur"],
  ["applications", "Teklif gönder ve aday ekranında kabul et"],
  ["gate", "Örnek yoklama koduyla giriş ve çıkış yap"],
  ["pay", "Örnek bordroyu hesapla"],
];
const statuses = [
  "Başvuru yok",
  "Yeni başvuru",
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
const seed = () => [
  { id: 1, role: 0, slot: 0, seats: 4, phase: 0 },
  { id: 2, role: 1, slot: 1, seats: 2, phase: 0 },
];
let jobs = seed();
let view = "overview";
const options = (values) =>
  values.map((value, i) => `<option value="${i}">${value}</option>`).join("");
const btn = (act, label, index, alt = false) =>
  `<button class="btn${alt ? " alt" : ""}" type="button" data-action="${act}"${index ? ` data-id="${index}"` : ""}>${label}</button>`;
const tag = (text) => `<span class="tag">${text}</span>`;
const empty = (text, action, label) =>
  `<div class="empty"><p>${text}</p>${action ? `<div class="actions">${btn(action, label, null, true)}</div>` : ""}</div>`;
const card = (j, contents) =>
  `<article class="card"><small class="card-kicker">DEMO İLANI · ${String(j.id).padStart(2, "0")}</small><h3>${roles[j.role]}</h3><div class="tags">${tag(slots[j.slot])}${tag(statuses[j.phase])}</div><p>6 saat · ${j.seats} kontenjan · ${lira.format(rates[j.role])}/saat</p>${contents}</article>`;
const cards = (list, contents) =>
  `<div class="cards">${list.map((j) => card(j, contents(j))).join("")}</div>`;
const actions = (...buttons) =>
  `<div class="actions">${buttons.join("")}</div>`;
const choices = (values) =>
  values.map((value) => `<option>${value}</option>`).join("");
const head = () => views.find(([id]) => id === view)[1];
const gateCode = (job) => `BAFRA-${String(job.id).padStart(2, "0")}`;
const snippets = {
  overview:
    () => `<p class="support">Demo İK yetkilisi: <strong>${demoHr}</strong>. Gerçek hesap oluşturulmaz.</p>
    <div class="stats"><div class="stat"><strong>${jobs.length}</strong><span>Yayındaki örnek ilan</span></div><div class="stat"><strong>${jobs.filter((j) => j.phase >= 1).length}</strong><span>Temsili başvuru</span></div><div class="stat"><strong>${jobs.filter((j) => j.phase >= 3).length}</strong><span>Kabul edilen teklif</span></div></div>
    <p class="support">${peakLabel()} Bu sayılar gerçek tesis verisi değildir.</p>
    <h3>Bir vardiyayı baştan sona dene</h3><ol class="flow">${steps.map(([, title]) => `<li>${title}</li>`).join("")}</ol>
    ${actions(btn("recruit", "İlan yönetimine git"), btn("candidate", "Aday ilanlarını gör", null, true))}`,
  recruit:
    () => `<p class="support">Demo İK yetkilisi: <strong>${demoHr}</strong>. Örnek görev, saat ve kontenjan seç. İlan yalnız bu sekmenin aday görünümünde yayımlanır.</p>
    <form id="publish" class="form-pane"><h3>Yeni örnek ilan</h3><div class="fields">
    <label>Görev<select name="role">${options(roles)}</select></label>
    <label>Vardiya<select name="slot">${options(slots)}</select></label>
    <label>Kontenjan<select name="seats">${choices([1, 2, 3, 4, 5, 6, 8, 10])}</select></label></div>
    <div class="actions"><button class="btn" type="submit"${jobs.length >= 12 ? " disabled" : ""}>İlanı demo içinde yayımla</button></div>
    ${jobs.length >= 12 ? '<p class="meta">En fazla 12 örnek ilan açılabilir. Yeni bir tur için demoyu sıfırla.</p>' : ""}</form>
    ${cards(jobs, () => "")}`,
  candidate:
    () => `<p class="support">Örnek aday hesabı: Aday 01. Profil, CV ve kişisel bilgi girmeye gerek yok.</p>
    ${cards(jobs, (j) => (j.phase === 0 ? actions(btn("apply", "Başvur", j.id)) : j.phase === 2 ? actions(btn("accept", "Teklifi kabul et", j.id)) : ""))}`,
  applications:
    () => `<p class="support"><strong>${demoHr}</strong> yalnız bu sekmede oluşan örnek başvuruları görür.</p>
    ${
      jobs.some((j) => j.phase >= 1)
        ? cards(
            jobs.filter((j) => j.phase >= 1),
            (j) =>
              `<p>Temsili başvuran: <strong>Aday 01</strong></p>${j.phase === 1 ? actions(btn("offer", "Teklif gönder", j.id)) : j.phase === 2 ? actions(btn("candidate", "Aday görünümüne geç", null, true)) : ""}`,
          )
        : empty("Henüz örnek başvuru yok.", "candidate", "Aday ilanlarına git")
    }`,
  gate: () => `<p class="support">QR yerine test koduyla giriş ve çıkışı canlandırır. Kamera açılmaz, gerçek yoklama tutulmaz.</p>
    <div class="stats" aria-label="Temsili akşam yoğunluğu"><div class="stat"><strong>${peak.start}–${peak.end}</strong><span>Yoğunluk aralığı</span></div><div class="stat"><strong>${peak.staff}</strong><span>Temsili çalışan</span></div><div class="stat"><strong>${peak.stations}</strong><span>Örnek QR noktası</span></div></div>
    <p class="support">Bunlar demo senaryosu değerleridir; bu ekran toplu istek göndermez.</p>
    ${
      jobs.some((j) => j.phase >= 3)
        ? cards(
            jobs.filter((j) => j.phase >= 3),
            (j) =>
              j.phase > 4
                ? "<p>Altı saatlik temsili vardiya tamamlandı.</p>"
                : `<form data-gate="${j.id}"><p>Örnek kod: <code>${gateCode(j)}</code></p><label>Yoklama kodu<input name="code" maxlength="24" autocomplete="off" required placeholder="Örnek kodu yaz"></label><div class="actions"><button class="btn" type="submit">${j.phase === 3 ? "Girişi kaydet" : "Çıkışı kaydet"}</button></div></form>`,
          )
        : empty(
            "Yoklama için bir adayın vardiya teklifini kabul etmesi gerekiyor.",
            "applications",
            "Başvuruları aç",
          )
    }`,
  pay: () => `<p class="support">Altı saat × örnek saat ücreti. Vergi, kesinti ve banka transferi uygulanmaz; bu resmî bordro değildir.</p>
    ${
      jobs.some((j) => j.phase >= 5)
        ? cards(
            jobs.filter((j) => j.phase >= 5),
            (j) =>
              j.phase === 5
                ? actions(btn("calculate", "Örnek bordroyu hesapla", j.id))
                : `<p><strong>Örnek tutar: ${lira.format(rates[j.role] * 6)}</strong> · Transfer yapılmadı.</p>`,
          )
        : empty(
            "Bordro örneği için yoklamada giriş ve çıkışı tamamla.",
            "gate",
            "Yoklamaya git",
          )
    }`,
};
function render(message = "", error = false, focusHeading = false) {
  const active = document.activeElement;
  const previous =
    active instanceof HTMLElement && active.dataset.action
      ? { action: active.dataset.action, id: active.dataset.id }
      : null;
  root.innerHTML = `<aside class="rail"><p class="card-kicker">ÇALIŞMA ALANI</p><nav aria-label="Demo bölümleri">
    ${views.map(([id, title], i) => `<button type="button" data-action="${id}"${view === id ? ' aria-current="page"' : ""}><span class="index" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>${title}</button>`).join("")}</nav></aside>
    <section class="stage" aria-labelledby="stage-heading"><div class="stage-head"><div><p class="card-kicker">LIVE STAFF · ÜRÜN TURU</p><h2 tabindex="-1" id="stage-heading">${head()}</h2></div>${btn("reset", "Demoyu sıfırla", null, true)}</div>
    <p id="feedback" aria-live="${error ? "assertive" : "polite"}" data-error="${error}"></p>${snippets[view]()}</section>`;
  const previousControl = previous
    ? [...root.querySelectorAll("button[data-action]")].find(
        (item) =>
          item.dataset.action === previous.action &&
          item.dataset.id === previous.id,
      )
    : null;
  if (focusHeading || (previous && !previousControl))
    root.querySelector("#stage-heading").focus();
  else if (previousControl) previousControl.focus();
  root.querySelector("#feedback").textContent = message;
}
function feedback(message) {
  const node = root.querySelector("#feedback");
  node.dataset.error = "true";
  node.setAttribute("aria-live", "assertive");
  node.textContent = message;
}
const transitions = {
  apply: [0, "Örnek başvuru alındı. İK ekranından teklif verebilirsin."],
  offer: [1, "Teklif gönderildi. Aday görünümünden kabul edebilirsin."],
  accept: [2, "Örnek vardiya kabul edildi; yoklama açıldı."],
  calculate: [5, "Örnek bordro hesaplandı. Ödeme yapılmadı."],
};
root.addEventListener("click", (event) => {
  const control =
    event.target instanceof Element &&
    event.target.closest("button[data-action]");
  if (!control) return;
  const { action, id } = control.dataset;
  if (views.some(([key]) => key === action)) {
    view = action;
    render("", false, true);
    return;
  }
  if (action === "reset") {
    jobs = seed();
    view = "overview";
    render("Demo başlangıç durumuna döndü.", false, true);
    return;
  }
  if (!Object.hasOwn(transitions, action)) return;
  const job = jobs.find((item) => item.id === Number(id));
  const [from, success] = transitions[action];
  if (!job || job.phase !== from) return;
  job.phase++;
  render(success, false, true);
});
root.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  const data = new FormData(form);
  if (form.id === "publish") {
    const role = Number(data.get("role")),
      slot = Number(data.get("slot")),
      seats = Number(data.get("seats"));
    if (
      !Number.isInteger(role) ||
      !roles[role] ||
      !Number.isInteger(slot) ||
      !slots[slot] ||
      ![1, 2, 3, 4, 5, 6, 8, 10].includes(seats) ||
      jobs.length >= 12
    ) {
      feedback("İlan seçeneklerini kontrol et.");
      return;
    }
    jobs = [
      {
        id: Math.max(...jobs.map((j) => j.id)) + 1,
        role,
        slot,
        seats,
        phase: 0,
      },
      ...jobs,
    ];
    render("İlan bu demoda yayımlandı. Aday görünümünde hazır.", false, true);
    return;
  }
  const job = jobs.find((item) => item.id === Number(form.dataset.gate));
  if (!job || ![3, 4].includes(job.phase)) return;
  if (String(data.get("code")).trim().toUpperCase() !== gateCode(job)) {
    feedback("Örnek kod eşleşmedi. Ekrandaki kodu yaz.");
    form.querySelector("input").focus();
    return;
  }
  job.phase++;
  render(
    job.phase === 4
      ? "Örnek giriş kaydedildi."
      : "Örnek çıkış kaydedildi; bordro örneği hazır.",
    false,
    true,
  );
});
render();
