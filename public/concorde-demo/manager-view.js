/** Public demo UI only; mutation authorization and records remain in the existing demo API. */
export const hrTabs = {
  overview: "Genel bakış",
  recruit: "İlan yönetimi",
  applications: "Başvurular",
  shifts: "Vardiyalar",
  attendance: "Canlı yoklama",
  pay: "Örnek bordro",
};
export const hrGroups = [
  ["İŞE ALIM", ["overview", "recruit", "applications"]],
  ["OPERASYON", ["shifts", "attendance"]],
  ["YÖNETİM", ["pay"]],
];
export function managerCounts(jobs) {
  const count = (f) => jobs.filter(f).length;
  return {
    activeListings: count((j) => !j.closed && j.phase === 0),
    capacity: jobs
      .filter((j) => !j.closed && j.phase === 0)
      .reduce((sum, j) => sum + j.seats, 0),
    applications: count((j) => j.phase >= 1),
    newApplications: count((j) => j.phase === 1),
    reviewed: count((j) => j.phase === 2),
    offered: count((j) => j.phase === 3),
    accepted: count((j) => j.phase >= 4),
    awaitingEntry: count((j) => j.phase === 4),
    inside: count((j) => j.phase === 5),
    exited: count((j) => j.phase >= 6),
    payrollWaiting: count((j) => j.phase === 6),
    calculated: count((j) => j.phase === 7),
  };
}
export function managerMatches(jobs, filter, roles, slots) {
  const q = filter.query.toLocaleLowerCase("tr");
  return jobs.filter(
    (j) =>
      (!filter.slot || String(j.slot) === filter.slot) &&
      (!filter.status ||
        (filter.status === "closed"
          ? j.closed
          : !j.closed && String(j.phase) === filter.status)) &&
      (!q ||
        [roles[j.role], slots[j.slot], "Bafra"]
          .join(" ")
          .toLocaleLowerCase("tr")
          .includes(q)),
  );
}
const paneButton = (id, label, extra = "") =>
  `<button type="button" class="btn alt" data-pane="${id}" ${extra}>${label}</button>`;
export function managerNavigation(pane, counts) {
  return `<nav class="demo-manager-nav" aria-label="İK bölümleri">${hrGroups
    .map(
      ([label, ids]) =>
        `<section class="demo-nav-group" aria-label="${label}"><p>${label}</p>${ids
          .map(
            (id) =>
              `<button type="button" data-pane="${id}" ${pane === id ? 'aria-current="page"' : ""}><span>${hrTabs[id]}</span>${id === "applications" && counts.newApplications ? `<b aria-hidden="true">${counts.newApplications}</b>` : ""}<span class="demo-nav-arrow" aria-hidden="true">›</span></button>`,
          )
          .join("")}</section>`,
    )
    .join("")}</nav>`;
}

export function managerFilters({
  filter,
  pane,
  slots,
  statuses,
  escape,
  count,
}) {
  const available =
    pane === "applications"
      ? [1, 2, 3, 4, 5, 6, 7]
      : pane === "attendance"
        ? [4, 5, 6, 7]
        : [0, 1, 2, 3, 4, 5, 6, 7];
  return `<form class="demo-manager-filter" data-form="managerSearch" aria-label="Tesis kayıtlarında ara">
    <label>Görev veya konum<input type="search" name="query" value="${escape(filter.query)}" maxlength="60" placeholder="Örn. mutfak"/></label>
    <label>Vardiya<select name="slot"><option value="">Tümü</option>${slots.map((slot, i) => `<option value="${i}" ${String(i) === filter.slot ? "selected" : ""}>${escape(slot)}</option>`).join("")}</select></label>
    <label>Durum<select name="status"><option value="">Tümü</option>${available.map((i) => `<option value="${i}" ${String(i) === filter.status ? "selected" : ""}>${escape(statuses[i])}</option>`).join("")}${pane === "applications" || pane === "attendance" ? "" : `<option value="closed" ${filter.status === "closed" ? "selected" : ""}>Kapalı</option>`}</select></label>
    <button class="btn" type="submit">Filtrele</button>
    <button class="btn alt" type="button" data-action="clearManagerFilters">Temizle</button>
  </form><p class="meta" role="status">${count} örnek kayıt gösteriliyor</p>`;
}

export function managerOverview({
  state,
  roles,
  slots,
  statuses,
  rates,
  lira,
  escape,
}) {
  const counts = managerCounts(state.jobs);
  const completed = counts.calculated;
  const total = state.jobs
    .filter((j) => j.phase === 7)
    .reduce((sum, j) => sum + rates[j.role] * 6, 0);
  const active = state.jobs.filter((j) => !j.closed && j.phase === 0);
  const first = state.jobs.filter((j) => j.phase >= 1);
  const items = [
    ["recruit", "İlan yönetimi", counts.activeListings, "Yayındaki örnek ilan"],
    [
      "applications",
      "Başvuru inceleme",
      counts.newApplications + counts.reviewed,
      "İnceleme / teklif bekliyor",
    ],
    ["attendance", "Canlı yoklama", counts.inside, "İçerideki örnek aday"],
    ["pay", "Bordro kontrolü", counts.payrollWaiting, "Hesaplama bekliyor"],
  ];
  return `<section class="demo-manager-intro"><div><p class="card-kicker">CONCORDE BAFRA · OPERASYON MASASI</p><h3>Bugünün vardiya akışını yönetin.</h3><p>İlan, başvuru, teklif, giriş-çıkış ve örnek bordro aynı test odasında.</p></div>${paneButton("recruit", "Yeni örnek ilan")}</section>
  <div class="demo-manager-metrics"><article><span>Başvuruya açık ilan</span><strong>${counts.activeListings}</strong><small>${counts.capacity} ilan kontenjanı</small></article><article><span>Temsili başvuru</span><strong>${counts.applications}</strong><small>${counts.newApplications} yeni başvuru</small></article><article><span>Kabul edilen teklif</span><strong>${counts.accepted}</strong><small>${counts.awaitingEntry} giriş bekliyor</small></article><article><span>İçerideki örnek aday</span><strong>${counts.inside}</strong><small>${counts.exited} çıkış kaydı</small></article></div>
  <div class="demo-manager-split">
    <section class="demo-manager-surface">
      <div class="demo-manager-section-title"><div><p class="card-kicker">İŞLEM MERKEZİ</p><h3>Öncelikli işlemler</h3></div></div>
      <ul class="demo-manager-queue">${items.map(([id, label, value, meta]) => `<li><button data-pane="${id}" type="button"><b>${value}</b><span><strong>${label}</strong><small>${meta}</small></span><i aria-hidden="true">→</i></button></li>`).join("")}</ul>
    </section>
    <section class="demo-manager-surface"><div class="demo-manager-section-title"><div><p class="card-kicker">VARDİYA PLANI</p><h3>Başvuruya açık vardiyalar</h3></div>${paneButton("shifts", "Tüm vardiyalar")}</div>
      <ul class="demo-manager-list">${
        active.length
          ? active
              .slice(0, 4)
              .map(
                (j) =>
                  `<li><span><strong>${escape(roles[j.role])}</strong><small>${escape(slots[j.slot])}</small></span><b>${j.seats} yer</b></li>`,
              )
              .join("")
          : "<li><span>Henüz başvuruya açık vardiya yok.</span></li>"
      }</ul>
      <div class="demo-manager-summary"><span><small>Hesaplanan örnek bordro</small><strong>${lira.format(total)}</strong></span><span><small>Hesaplanan kayıt</small><strong>${completed}</strong></span></div>
      <small>Örnek tutar, gerçek otel bordrosu veya transfer değildir.</small>
    </section>
  </div>
  <section class="demo-manager-surface"><div class="demo-manager-section-title"><div><p class="card-kicker">UÇTAN UCA ÖRNEK AKIŞ</p><h3>Bir vardiyayı baştan sona dene</h3></div></div>
  <ol class="demo-manager-flow"><li><b>01</b><span>İlanı aç</span></li><li><b>02</b><span>Başvuruyu değerlendir</span></li><li><b>03</b><span>Aday teklifi kabul etsin</span></li><li><b>04</b><span>Kapı yoklamasını tamamla</span></li><li><b>05</b><span>Örnek bordroyu hesapla</span></li></ol>
  <p class="meta">${first.length ? first.length + " örnek başvuru bu odada ilerliyor; her test akışı tek aday içerir." : "Başlangıç odasında aday işlemi yok. Aday hesabı oluşturup başvurarak akışı başlatın."}</p></section>
  <details class="demo-role-boundary"><summary>Korumalı pilotta hangi alanlar var?</summary><p>Bu anahtarsız ürün turu İK ve kapı rollerine, örnek ilanlara, tek aday akışına ve örnek bordroya ayrılmıştır. Aday havuzu, departman planlaması, mesajlar, incelemeler, ayrı finans hazırlayan/onaylayan, raporlar, tesis ayarları ve denetim izi <a href="/giris">korumalı pilotta</a> yetkili rollere açıktır. Gerçek işe alım veya ödeme yapılmaz.</p></details>`;
}

export function managerAttendance({ state, jobs, cards, escape, statuses }) {
  const n = managerCounts(jobs);
  return `<div class="demo-manager-metrics"><article><span>Giriş bekleniyor</span><strong>${n.awaitingEntry}</strong></article><article><span>İçeride</span><strong>${n.inside}</strong></article><article><span>Çıkış kaydı</span><strong>${n.exited}</strong></article></div>
   <p class="support">Bu görünüm mevcut örnek başvuru akışının sunucu durumunu gösterir. İK yoklamayı değiştiremez; geçişler aday tarafından, kapı koduyla onaylanır.</p>
   ${cards(jobs, (j) => `<p class="meta">Durum: ${escape(statuses[j.phase])}</p>`)}
   <p class="meta">${state.jobs.some((j) => j.phase >= 4) ? "Yoklamayı denemek için Hesap değiştir üzerinden örnek kapı görevlisine geçin." : "Aday bir teklifi kabul ettiğinde vardiyası burada görünür."}</p>`;
}
