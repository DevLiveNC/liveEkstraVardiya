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

export function landingView({
  jobs, filtering, filterRole, filterSlot, sortOrder, flow, flowStep, roles, slots, rates, lira, paths, escape, notice,
}) {
  const { list, counts, total } = selectLandingJobs(jobs, {
    query: filtering, role: filterRole, slot: filterSlot, order: sortOrder, roles, slots, rates,
  });
  const facets = [["", "Tüm alanlar", total], ...categories.map(({ title }, i) => [String(i), title, counts[i]])];
  const availableByArea = categories.map((_, i) => jobs.filter((job) => job.role === i).length);
  const seatCount = jobs.reduce((sum, job) => sum + Number(job.seats), 0);
  const availableSlots = [...new Set(jobs.map((job) => job.slot))].sort((a, b) => a - b);
  const hasFilters = Boolean(filterRole || filtering || filterSlot || sortOrder !== "shift");

  return `<section class="ls-section ls-departments" id="is-alanlari" aria-labelledby="categories-heading">
    <div class="ls-section-head ls-editorial-head">
      <div><p class="ls-editorial-label">Otel operasyonları</p><h2 id="categories-heading">Çalışma alanını keşfet.</h2><p>Her ekibin işini tanı, ilgini çeken alandaki örnek vardiyaları aç.</p></div>
      <span class="ls-department-count">4 iş alanı · temsili senaryo</span>
    </div>
    <div class="ls-category-grid ls-editorial-grid">${categories.map(({ title, summary, art }, i) =>
      `<button class="ls-tile ls-editorial-tile" type="button" data-role-filter="${i}" data-filter-scroll="yes">
        <span class="ls-tile-index" aria-hidden="true">0${i + 1}</span>
        <span class="ls-editorial-copy"><span class="ls-tile-availability">${availableByArea[i] ? `${availableByArea[i]} örnek ilan` : "Şu an örnek ilan yok"}</span><strong>${title}</strong><small>${summary}</small>
          <span class="ls-tile-cta">İlanları gör ${arrow(16)}</span></span>
        <img class="ls-role-visual" src="/concorde-demo/roles/${art}.webp" width="600" height="450" alt="" loading="lazy" decoding="async" />
      </button>`).join("")}</div>
  </section>
  <section class="ls-section ls-explorer ls-workboard" id="ilanlar" aria-labelledby="stage-heading">${notice}
    <div class="ls-workboard-head ls-section-head ls-editorial-head"><div>
      <p class="ls-editorial-label">Örnek ilan panosu</p>
      <h2 tabindex="-1" id="stage-heading">Açık vardiya ilanları</h2>
      <p>Görevi, saati ve örnek ücreti karşılaştır. Başvuru için örnek aday hesabı gerekir.</p>
    </div><span class="ls-workboard-context">Bafra · Bağımsız demo</span></div>
    <dl class="ls-board-overview" aria-label="Örnek ilan havuzu"><div><dt>Açık örnek ilan</dt><dd>${jobs.length}</dd></div><div><dt>İlanlarda belirtilen kontenjan</dt><dd>${seatCount}</dd></div><div><dt>İlanı bulunan iş alanı</dt><dd>${availableByArea.filter(Boolean).length} / ${categories.length}</dd></div></dl>
    <div class="ls-workboard-tools">
      <form class="ls-search ls-workboard-form" data-form="search" role="search" aria-label="Örnek vardiyada ara">
        <label>Görev veya konum<input type="search" name="query" maxlength="60" value="${escape(filtering)}" placeholder="Örn. mutfak Bafra"></label>
        <label><span id="ls-visit-slot-label">Vardiya</span><select name="slot" aria-labelledby="ls-visit-slot-label">${valueOptions([["", "Tüm vardiyalar"], ...availableSlots.map((i) => [String(i), slots[i]])], filterSlot, escape)}</select></label>
        <label><span id="ls-visit-order-label">Sırala</span><select name="order" aria-labelledby="ls-visit-order-label">${valueOptions([["shift", "Vardiya sırası"], ["pay", "Saatlik ücret: yüksekten"], ["seats", "Kontenjan: yüksekten"]], sortOrder, escape)}</select></label>
        <button class="ls-action ls-action-primary" type="submit">Sonuçları getir ${arrow(16)}</button>
      </form>
      <div class="ls-filters" role="group" aria-label="Vardiya alanı">${facets.map(([value, label, count]) =>
        `<button type="button" class="ls-filter" data-role-filter="${value}" aria-pressed="${filterRole === value}">${label} <span>${count}</span></button>`).join("")}</div>
    </div>
    <div class="ls-result-bar">
      <p class="ls-list-count" role="status"><strong>${list.length}</strong> açık örnek vardiya${filtering ? ` · “${escape(filtering)}”` : ""}</p>
      ${hasFilters ? '<button class="ls-reset-filters" type="button" data-action="clearFilters">Filtreleri temizle</button>' : ""}
    </div>
    ${list.length ? `<div class="ls-job-list">${list.map((j) => `<article class="ls-job">
      <div class="ls-job-role"><div><p class="ls-job-category">${categories[j.role]?.title ?? ""} · Örnek ilan ${String(j.id).padStart(2, "0")}</p><h3>${escape(roles[j.role])}</h3></div></div>
      <dl class="ls-job-data"><div><dt>Vardiya</dt><dd>${escape(slots[j.slot])}</dd></div><div><dt>Saatlik örnek ücret</dt><dd>${lira.format(rates[j.role])}</dd></div></dl>
      <div class="ls-job-action-group"><span>Bafra · ${Number(j.seats)} kontenjan</span>
        <a class="ls-action ls-action-secondary" href="${paths.candidate}#ilan-${Number(j.id)}" data-route="candidate" data-wanted="${Number(j.id)}">İlanı incele ${arrow(16)}</a></div>
      <details class="ls-job-details"><summary>Görev ve başvuru bilgisi</summary><p>${categories[j.role]?.summary ?? ""} Bu ilan demo amaçlıdır. Başvuru akışında gerçek kişisel bilgi istenmez.</p></details>
    </article>`).join("")}</div>` : `<div class="ls-no-jobs"><strong>Eşleşen örnek ilan yok.</strong><p>Aramanı kısaltabilir veya farklı bir vardiya seçebilirsin.</p><button type="button" class="ls-action ls-action-secondary" data-action="clearFilters">Tüm ilanlara dön</button></div>`}
  </section>
  ${landingProcess({ flow, paths, activeStep: flowStep })}
  <section class="ls-section ls-close" aria-labelledby="close-heading">
    <div>
      <p class="ls-editorial-label">Demo akışı</p>
      <h2 id="close-heading">Örnek vardiyayı uçtan uca dene.</h2>
      <p>Aday hesabı ve tesis paneli yalnız bu tarayıcıdaki örnek odaya açılır. Gerçek başvuru alınmaz.</p>
    </div>
    <div class="ls-close-actions">
      <a class="ls-action ls-action-primary" href="${paths.candidate}" data-route="candidate">Aday girişini aç</a>
      <a class="ls-action ls-action-secondary" href="${paths.manager}" data-route="manager">Tesis panelini aç</a>
    </div>
  </section>`;
}
