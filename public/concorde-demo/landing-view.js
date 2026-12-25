import { landingProcess } from "./landing-process.js";

const categories = [
  { title: "Banket ve servis", summary: "Karşılama, masa düzeni ve etkinlik servisi.", art: "servis" },
  { title: "Mutfak", summary: "Hazırlık, servis akışı ve mutfak ekibine destek.", art: "mutfak" },
  { title: "Kat hizmetleri", summary: "Oda hazırlığı ve misafir alanlarının düzeni.", art: "kat" },
  { title: "Etkinlik ekibi", summary: "Salon kurulumu ve etkinlik operasyonu.", art: "etkinlik" },
];
const arrow = (size = 18) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const normalize = (text) => text.toLocaleLowerCase("tr").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
const searchTokens = (query) => normalize(query.trim()).split(/\s+/).filter(Boolean);

export function selectLandingJobs(jobs, { query, role, slot, order, roles, slots, rates }) {
  const tokens = searchTokens(query);
  const matches = jobs.filter((job) => {
    const haystack = normalize([roles[job.role], categories[job.role]?.title,
      slots[job.slot], "Concorde Bafra Kuzey Kıbrıs KKTC"].filter(Boolean).join(" "));
    return (slot === "" || String(job.slot) === slot) && tokens.every((token) => haystack.includes(token));
  });
  const counts = categories.map((_, index) => matches.filter((job) => job.role === index).length);
  const list = matches.filter((job) => role === "" || String(job.role) === role);
  if (order === "pay") list.sort((a, b) => rates[b.role] - rates[a.role] || a.slot - b.slot);
  else if (order === "seats") list.sort((a, b) => b.seats - a.seats || a.slot - b.slot);
  else list.sort((a, b) => a.slot - b.slot || a.id - b.id);
  return { list, counts, total: matches.length };
}

const valueOptions = (items, selected, escape) => items.map(([value, name]) =>
  `<option value="${escape(value)}"${value === selected ? " selected" : ""}>${escape(name)}</option>`).join("");

// All values originate in the existing synthetic room. This module owns only presentation.
const icon = (name, size = 20) => {
  const paths = {
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    location: '<path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    group: '<circle cx="9" cy="8" r="3"/><path d="M3 19v-2a6 6 0 0 1 12 0v2M15 5a3 3 0 0 1 0 6m3 2a5 5 0 0 1 3 5"/>',
    shield: '<path d="M12 3 4 6v5c0 5 3.5 8 8 10 4.5-2 8-5 8-10V6l-8-3Z"/><path d="m8.5 12 2.4 2.4 4.6-5"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    person: '<circle cx="12" cy="7" r="3.5"/><path d="M4 20v-1a8 8 0 0 1 16 0v1"/>',
    building: '<path d="M4 21V5h10v16M14 10h6v11M2 21h20M8 9h2m-2 4h2m-2 4h2m6-3h1m-1 4h1"/>',
  };
  return `<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths[name] ?? paths.arrow}</svg>`;
};
const sectionKicker = (number, name) => `<p class="ls-rebuild-kicker"><span>${number}</span> ${name}</p>`;
const jobCard = (j, { roles, slots, rates, lira, paths, escape }) => {
  const [day, duration] = String(slots[j.slot] ?? "").split(/\s*·\s*/, 2);
  return `<article class="ls-rebuild-job">
      <div class="ls-rebuild-job-main">
        <div class="ls-rebuild-job-art"><img src="/concorde-demo/roles/${categories[j.role]?.art ?? "servis"}.webp" width="600" height="450" alt="" loading="lazy" decoding="async" /></div>
        <div class="ls-rebuild-job-title"><p>${categories[j.role]?.title ?? ""} <span>·</span> Örnek ilan ${String(j.id).padStart(2, "0")}</p><h3>${escape(roles[j.role])}</h3><span class="ls-rebuild-job-location">${icon("location",16)} Concorde Bafra · KKTC</span></div>
        <div class="ls-rebuild-job-price"><strong>${lira.format(rates[j.role])}</strong><span> / saat · örnek ücret</span></div>
      </div>
      <dl class="ls-rebuild-job-facts">
        <div>${icon("clock")}<div><dt>Vardiya</dt><dd>${escape(day)}${duration ? ` <span>· ${escape(duration)}</span>` : ""}</dd></div></div>
        <div>${icon("group")}<div><dt>Kontenjan</dt><dd>${Number(j.seats)} kişilik ilan</dd></div></div>
      </dl>
      <div class="ls-rebuild-job-foot">
        <details><summary>Görev ve başvuru bilgisi ${icon("chevron",16)}</summary><p>${categories[j.role]?.summary ?? ""} Bu ilan demo amaçlıdır. Başvuru akışında gerçek kişisel bilgi istenmez.</p></details>
        <a class="ls-rebuild-button ls-rebuild-primary" href="${paths.candidate}#ilan-${Number(j.id)}" data-route="candidate" data-wanted="${Number(j.id)}">İlanı incele ${arrow(16)}</a>
      </div>
    </article>`;
};

export function landingStatus({ loading, offline, notice }) {
  return `<section class="ls-rebuild ls-rebuild-status" id="ilanlar" aria-labelledby="stage-heading" aria-busy="${loading}">
    <div class="ls-rebuild-status-card">
      ${sectionKicker("02", "Örnek ilan panosu")}
      <h2 tabindex="-1" id="stage-heading">${loading ? "İlanlar hazırlanıyor…" : offline ? "İnternet bağlantısı bulunamadı" : "Demo yüklenemedi"}</h2>
      <p>${loading ? "Örnek odanın güncel ilanları alınıyor." : offline ? "Bağlantını kontrol et ve yeniden dene. Güncel ilan bilgisi şu anda gösterilemiyor." : "Oturum verisine ulaşılamadı. Biraz sonra yeniden deneyin."}</p>
      ${loading ? '<div class="ls-rebuild-loading" role="status" aria-label="İlanlar yükleniyor"><span></span><span></span><span></span></div>' : `${notice}<button type="button" class="ls-rebuild-button ls-rebuild-primary" data-action="retry">Yeniden dene ${arrow()}</button>`}
    </div>
  </section>`;
}

export function landingView({
  jobs, filtering, filterRole, filterSlot, sortOrder, flow, flowStep, roles, slots, rates, lira, paths, escape, notice,
}) {
  const { list, counts, total } = selectLandingJobs(jobs, {
    query: filtering, role: filterRole, slot: filterSlot, order: sortOrder, roles, slots, rates,
  });
  const facets = [["", "Tüm alanlar", total], ...categories.map(({ title }, i) => [String(i), title, counts[i]])];
  const availableByArea = categories.map((_, i) => jobs.filter((job) => job.role === i).length);
  const seatCount = jobs.reduce((sum, job) => sum + Number(job.seats), 0);
  // List all valid shift choices, even if a formerly selected shift has no current match.
  const availableSlots = slots.map((_, i) => i);
  const hasFilters = Boolean(filterRole || filtering || filterSlot || sortOrder !== "shift");
  const selectedLabel = facets.find(([value]) => value === filterRole)?.[1] ?? "Tüm alanlar";
  return `<div class="ls-rebuild">
  <section class="ls-rebuild-section ls-rebuild-discovery" id="is-alanlari" aria-labelledby="categories-heading">
    <div class="ls-rebuild-section-head">
      <div>${sectionKicker("01", "İş alanları")}<h2 id="categories-heading">Misafirperverliğin<br class="ls-rebuild-desktop-break"> her alanında yerini bul.</h2></div>
      <p>Her ekibin sorumlulukları farklı. Sana uygun çalışma alanını seç, ilan panosundaki ilgili örnek vardiyaları doğrudan incele.</p>
    </div>
    <div class="ls-rebuild-category-grid">${categories.map(({ title, summary, art }, i) =>
      `<button class="ls-rebuild-category" type="button" data-role-filter="${i}" data-filter-scroll="yes">
        <span class="ls-rebuild-category-visual"><span class="ls-rebuild-category-index">0${i + 1}</span><img src="/concorde-demo/roles/${art}.webp" width="600" height="450" alt="" loading="lazy" decoding="async" /></span>
        <span class="ls-rebuild-category-content"><span class="ls-rebuild-category-availability"><span aria-hidden="true" class="${availableByArea[i] ? "available" : ""}"></span>${availableByArea[i] ? `${availableByArea[i]} örnek ilan` : "Şu an örnek ilan yok"}</span><strong>${title}</strong><small>${summary}</small>
          <span class="ls-rebuild-category-link">İlanları gör <span>${arrow(16)}</span></span></span>
      </button>`).join("")}</div>
    <div class="ls-rebuild-discovery-note">${icon("shield",19)} <span>İlanı olmayan iş alanlarını da keşfedebilirsin. Gösterilen fırsatlar bağımsız demo senaryosuna aittir.</span><a href="#ilanlar">Tüm ilanlara git ${arrow(16)}</a></div>
  </section>
  <section class="ls-rebuild-section ls-rebuild-board" id="ilanlar" aria-labelledby="stage-heading">${notice}
    <div class="ls-rebuild-section-head">
      <div>${sectionKicker("02", "Vardiya panosu")}<h2 tabindex="-1" id="stage-heading">Açık vardiya ilanları</h2></div><p>Görevi, mesai saatini ve örnek ücreti bir arada karşılaştır. Başvuru için örnek aday hesabı gerekir.</p>
    </div>
    <dl class="ls-rebuild-overview" aria-label="Örnek ilan havuzu"><div><dt>Açık örnek ilan</dt><dd>${jobs.length}</dd></div><div><dt>İlanlarda belirtilen kontenjan</dt><dd>${seatCount}</dd></div><div><dt>İlanı bulunan iş alanı</dt><dd>${availableByArea.filter(Boolean).length} / ${categories.length}</dd></div><div class="ls-rebuild-overview-context">${icon("location",24)}<span><strong>Bafra, KKTC</strong><small>Temsili tesis</small></span></div></dl>
    <div class="ls-rebuild-board-grid">
      <aside class="ls-rebuild-finder" aria-labelledby="ls-finder-title">
        <div class="ls-rebuild-finder-head"><div><p>Arama ve filtreler</p><h3 id="ls-finder-title">Vardiyanı seç</h3></div>${icon("search",24)}</div>
        <form class="ls-rebuild-form" data-form="search" role="search" aria-label="Örnek vardiyada ara">
          <label>Görev veya konum<span class="ls-rebuild-input">${icon("search",18)}<input type="search" name="query" maxlength="60" value="${escape(filtering)}" placeholder="Örn. mutfak Bafra"></span></label>
          <label><span id="ls-visit-slot-label">Vardiya</span><select name="slot" aria-labelledby="ls-visit-slot-label">${valueOptions([["", "Tüm vardiyalar"], ...availableSlots.map((i) => [String(i), slots[i]])], filterSlot, escape)}</select></label>
          <label><span id="ls-visit-order-label">Sırala</span><select name="order" aria-labelledby="ls-visit-order-label">${valueOptions([["shift", "Vardiya sırası"], ["pay", "Saatlik ücret: yüksekten"], ["seats", "Kontenjan: yüksekten"]], sortOrder, escape)}</select></label>
          <button class="ls-rebuild-button ls-rebuild-primary" type="submit">Sonuçları getir ${arrow(16)}</button>
        </form>
        <div class="ls-rebuild-facets" role="group" aria-label="Vardiya alanı"><p>İş alanı</p>${facets.map(([value, label, count]) =>
          `<button type="button" data-role-filter="${value}" aria-pressed="${filterRole === value}"><span>${label}</span> <span class="ls-rebuild-facet-count">${count}</span></button>`).join("")}</div>
      </aside>
      <div class="ls-rebuild-results">
        <div class="ls-rebuild-results-header"><div><p class="ls-rebuild-result-scope">${selectedLabel}${filterSlot ? ` · ${escape(slots[Number(filterSlot)].split(" · ")[0])}` : ""}</p><p class="ls-rebuild-result-count" role="status"><strong>${list.length}</strong> açık örnek vardiya${filtering ? ` · “${escape(filtering)}”` : ""}</p></div>${hasFilters ? '<button class="ls-rebuild-reset" type="button" data-action="clearFilters">Filtreleri temizle</button>' : '<span class="ls-rebuild-result-demo">Örnek ilanlar</span>'}</div>
        ${list.length ? `<div class="ls-rebuild-jobs">${list.map((j)=>jobCard(j,{roles,slots,rates,lira,paths,escape})).join("")}</div>` : `<div class="ls-rebuild-empty">${icon("search",32)}<strong>Eşleşen örnek ilan yok.</strong><p>${jobs.length ? "Aramanı kısaltabilir veya farklı bir vardiya ve çalışma alanı seçebilirsin." : "Bu örnek odada şu an açık ilan yok. Tesis panelinden örnek ilan oluşturabilirsin."}</p><button type="button" class="ls-rebuild-button ls-rebuild-secondary" data-action="clearFilters">Tüm ilanlara dön</button></div>`}
        <p class="ls-rebuild-board-note">${icon("shield",17)} İlanlar temsili olup gerçek işe alım veya ödeme taahhüdü değildir.</p>
      </div>
    </div>
  </section>
  ${landingProcess({ flow, paths, activeStep: flowStep })}
  <section class="ls-rebuild-section ls-rebuild-access" aria-labelledby="close-heading">
    <div class="ls-rebuild-section-head"><div>${sectionKicker("04", "Demo alanları")}<h2 id="close-heading">Örnek vardiyayı<br> uçtan uca dene.</h2></div><p>Aday ve tesis için ayrı çalışma alanları var. İkisini de bu tarayıcıya ait örnek odada deneyebilirsin.</p></div>
    <div class="ls-rebuild-access-grid">
      <article><span class="ls-rebuild-access-icon">${icon("person",26)}</span><p>Adaylar için</p><h3>İlanı gör. Başvur. Teklifi takip et.</h3><ul><li>Örnek hesap ve profil oluştur</li><li>Seçtiğin ilanla devam et</li><li>Vardiya giriş ve çıkışını dene</li></ul><a class="ls-rebuild-button ls-rebuild-primary" href="${paths.candidate}" data-route="candidate">Aday girişini aç ${arrow(18)}</a></article>
      <article><span class="ls-rebuild-access-icon">${icon("building",26)}</span><p>Tesis ekipleri için</p><h3>İhtiyacını planla. Vardiyayı yönet.</h3><ul><li>Örnek ilan aç ve adayları değerlendir</li><li>Teklifleri ve yoklamayı takip et</li><li>Örnek bordro hesaplamasını incele</li></ul><a class="ls-rebuild-button ls-rebuild-secondary" href="${paths.manager}" data-route="manager">Tesis panelini aç ${arrow(18)}</a></article>
    </div>
    <div class="ls-rebuild-safety">${icon("shield",22)}<div><strong>Yalnızca test amaçlıdır.</strong><p>Gerçek kişisel bilgi girmeyin. Concorde Bafra bağımsız bir örnek senaryodur; otelle resmî ortaklık, gerçek işe alım veya gerçek ödeme yoktur.</p></div></div>
  </section>
  </div>`;
}
