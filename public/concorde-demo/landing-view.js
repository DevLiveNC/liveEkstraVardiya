const categories = [
  [
    "Banket ve servis",
    "Otel etkinliklerinde karşılama ve salon servisi.",
    "M17 53h96m-88-8a40 40 0 0 1 80 0m-44-35a6 6 0 1 1 12 0m-57 52h98M39 76h55",
    "01 / SERVİS",
  ],
  [
    "Mutfak",
    "Hazırlık ve servis öncesi ekip desteği.",
    "M21 25h75v51H21z M12 30h106m-86 7c14 20 34 20 53 0M48 13h20m-10 0v12 M12 76h106",
    "02 / MUTFAK",
  ],
  [
    "Kat hizmetleri",
    "Misafir alanları ve oda hazırlığı.",
    "M19 54h100m-93 0V30h28a13 13 0 0 1 13 13v11m0-16h29a14 14 0 0 1 14 14v2M19 54v19m100-19v19M23 70h92",
    "03 / KAT",
  ],
  [
    "Etkinlik ekibi",
    "Sahne, salon ve organizasyon kurulumu.",
    "M29 77V32h73v45M22 76h87M24 33l40-22 42 22M42 41v23m21-23v23m21-23v23M19 23l8-6m80 6-8-6",
    "04 / ETKİNLİK",
  ],
];
const arrow = (size = 18) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const flows = {
  candidate: [
    [
      "Vardiyayı incele",
      "Saat, görev ve örnek ücreti anahtar girmeden karşılaştır.",
    ],
    [
      "Örnek hesapla başvur",
      "Üç kurgusal profil alanını doldur ve seçtiğin ilana başvur.",
    ],
    [
      "Teklifi takip et",
      "Teklifi kabul et, örnek vardiya ve kapı işlemlerini dene.",
    ],
  ],
  manager: [
    ["İlanı aç", "Örnek görev, saat ve kontenjanı tesis panelinde belirle."],
    [
      "Başvuruyu değerlendir",
      "Temsili profili incele ve uygun adaya vardiya teklifi ver.",
    ],
    [
      "Yoklamayı tamamla",
      "Kısa süreli test QR kodu ve örnek bordro akışını dene.",
    ],
  ],
};
export function landingView({
  jobs,
  filtering,
  filterRole,
  flow,
  roles,
  slots,
  rates,
  lira,
  paths,
  escape,
  notice,
}) {
  const search = filtering.trim().toLocaleLowerCase("tr");
  const list = jobs.filter(
    (j) =>
      (filterRole === "" || String(j.role) === filterRole) &&
      (!search ||
        [
          roles[j.role],
          categories[j.role]?.[0],
          slots[j.slot],
          "Concorde Bafra KKTC",
        ]
          .join(" ")
          .toLocaleLowerCase("tr")
          .includes(search)),
  );
  return `<section class="ls-section" id="is-alanlari" aria-labelledby="categories-heading">
    <div class="ls-section-head"><div><p class="ls-overline">İş alanları</p><h2 id="categories-heading">Otelde işin farklı yüzleri.</h2><p>İlgini çeken alanı seç; o alandaki örnek vardiyaları doğrudan gör.</p></div></div>
    <div class="ls-category-grid">${categories.map(([title, summary, draw, index], i) => `<button class="ls-tile" type="button" data-role-filter="${i}" data-filter-scroll="yes"><span class="ls-tile-kicker">${index}</span><strong>${title}</strong><small>${summary}</small><span class="ls-tile-arrow">${arrow(14)}</span><svg class="ls-tile-art" viewBox="0 0 130 90" aria-hidden="true"><path d="${draw}" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`).join("")}</div>
  </section>
  <section class="ls-section ls-explorer" id="ilanlar" aria-labelledby="stage-heading">${notice}
    <div class="ls-section-head"><div><p class="ls-overline">BAŞVURU PANOSU · CONCORDE BAFRA</p><h2 tabindex="-1" id="stage-heading">Açık vardiya ilanları</h2><p>İlanı herkes inceleyebilir. Başvuru için örnek aday hesabı gerekir.</p></div></div>
    <form class="ls-search" data-form="search" role="search" aria-label="Örnek vardiyada ara"><label>Göreve göre ara<input type="search" name="query" maxlength="60" value="${escape(filtering)}" placeholder="Örn. banket veya mutfak"></label><button class="ls-action ls-action-primary" type="submit">İlanları ara ${arrow(16)}</button></form>
    <div class="ls-filters" role="group" aria-label="Vardiya alanı">${[["", "Tüm alanlar"], ...categories.map(([name], i) => [String(i), name])].map(([value, label]) => `<button type="button" class="ls-filter" data-role-filter="${value}" aria-pressed="${filterRole === value}">${label}</button>`).join("")}</div>
    <p class="ls-list-count" role="status">${list.length} açık örnek vardiya${search ? " · arama sonucu" : ""}</p>
    ${list.length ? `<div class="ls-job-list">${list.map((j) => `<article class="ls-job"><div><small>ÖRNEK VARDİYA · ${String(j.id).padStart(2, "0")}</small><h3>${roles[j.role]}</h3><p>${slots[j.slot]}</p></div><div><b>${lira.format(rates[j.role])}<small> / saat</small></b><small>Bafra · ${j.seats} kontenjan</small></div><a class="ls-action ls-action-secondary" href="${paths.candidate}#ilan-${j.id}" data-route="candidate" data-wanted="${j.id}">İlanı incele ve başvur</a></article>`).join("")}</div>` : `<div class="ls-no-jobs"><p>Bu seçimle eşleşen örnek ilan yok.</p><div class="actions"><button type="button" class="ls-action ls-action-secondary" data-action="clearFilters">Filtreleri temizle</button></div></div>`}
  </section>
  <section class="ls-section" id="isleyis" aria-labelledby="flow-heading">
    <div class="ls-section-head"><div><p class="ls-overline">NASIL ÇALIŞIR?</p><h2 id="flow-heading">Bir vardiya, üç adım.</h2><p>Aday ve tesis tarafının aynı vardiyayı nasıl gördüğünü keşfet.</p></div>
    <div class="ls-flow-toggle" role="group" aria-label="Akışı role göre göster"><button type="button" data-flow="candidate" aria-pressed="${flow === "candidate"}">Aday akışı</button><button type="button" data-flow="manager" aria-pressed="${flow === "manager"}">Tesis akışı</button></div></div>
    <ol class="ls-flow">${flows[flow].map(([title, detail], i) => `<li><span>0${i + 1}</span><strong>${title}</strong><p>${detail}</p></li>`).join("")}</ol>
    <div class="ls-flow-link"><a class="ls-action ls-action-secondary" href="${paths[flow]}" data-route="${flow}">${flow === "candidate" ? "Aday hesabını aç" : "Tesis yönetimine git"} ${arrow(16)}</a></div>
  </section>
  <aside class="ls-banner" aria-labelledby="banner-heading"><div><p class="ls-overline">BİRLİKTE DENEYELİM</p><h2 id="banner-heading">Vardiyayı baştan sona görün.</h2><p>Yalnızca temsili ilanlar ve test hesapları bulunur. Otelle resmî bağlantısı yoktur.</p></div><div class="ls-banner-actions"><a class="ls-action ls-action-primary" href="#ilanlar">Açık ilanlara dön ${arrow(16)}</a><a class="ls-action ls-action-secondary" href="${paths.manager}" data-route="manager">Tesis panelini aç</a></div></aside>`;
}
