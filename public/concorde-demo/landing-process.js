const arrangements = {
  candidate: ["Aday deneyimi", [
    ["Vardiyayı incele", "Başvurmadan önce şartları karşılaştır", "İlanlarda görev tanımını, saat aralığını ve örnek ücreti bir arada gör. Çalışmak istediğin alanı seçerek listeyi daralt.", [["Görev","İş alanı ve rol"],["Program","Başlangıç ve bitiş saati"],["Ücret","Örnek saatlik tutar"]]],
    ["Örnek hesapla başvur", "Seçtiğin ilana örnek profilinle başvur", "Başvuru öncesi üç örnek profil alanını doldur. Demo gerçek iletişim bilgisi veya belge istemez.", [["Profil","İş alanı, deneyim ve müsaitlik"],["Başvuru","Seçili vardiyaya gönderilir"],["Veriler","Yalnızca örnek bilgiler"]]],
    ["Teklifi takip et", "Teklifi değerlendir, vardiya girişini dene", "Tesis ekibi teklif gönderdiğinde aday panelinden kabul et. Ardından örnek kapı koduyla giriş ve çıkış akışını deneyebilirsin.", [["Teklif","Aday panelinden takip"],["Vardiya","Kabul sonrası giriş ve çıkış"],["Kapı","Örnek kontrol kodu"]]],
  ]],
  manager: ["Tesis operasyonu", [
    ["İlanı aç", "Ekip ihtiyacını net bir vardiyaya çevir", "Tesis panelinde görev türünü, saat aralığını ve kontenjanı belirle. Yayımlanan örnek ilan aday ekranında görünür.", [["Görev","Vardiyanın iş alanı"],["Program","Örnek saat aralığı"],["Kapasite","İlandaki kontenjan"]]],
    ["Başvuruları değerlendir", "Başvuruyu incele ve teklif gönder", "Örnek aday profilini ve başvuru durumunu incele. Uygun gördüğün adaya aynı panelden vardiya teklifi ver.", [["İnceleme","Örnek aday profili"],["Karar","Teklif gönderimi"],["Takip","Aday yanıtı"]]],
    ["Yoklamayı tamamla", "Mesai hareketlerini kontrol et", "Yetkili kapı hesabıyla kısa süreli test kodunu doğrula. Giriş ve çıkışın ardından örnek bordro hesaplamasını incele.", [["Kapı","Kısa süreli test kodu"],["Yoklama","Giriş ve çıkış kaydı"],["Bordro","Örnek hesaplama; ödeme yok"]]],
  ]],
};
const arrow = '<svg aria-hidden="true" focusable="false" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>';
const number = (index) => String(index + 1).padStart(2, "0");

export function landingProcess({ flow, paths, activeStep = 0 }) {
  const role = flow === "manager" ? "manager" : "candidate";
  const [audience, steps] = arrangements[role];
  const i = Number.isInteger(activeStep) && activeStep >= 0 && activeStep < steps.length ? activeStep : 0;
  const [, title, detail, facts] = steps[i];
  const anchor = role === "candidate" && i === 0;
  const action = anchor ? "Açık ilanlara dön" : role === "candidate" ? "Aday alanını aç" : "Tesis paneline git";
  return `<section class="ls-rebuild-section ls-rebuild-process" id="isleyis" aria-labelledby="flow-heading">
    <div class="ls-rebuild-section-head"><div><p class="ls-rebuild-kicker"><span>03</span> İşleyiş</p><h2 id="flow-heading">İlandan vardiyaya</h2></div><p>Bir vardiyanın tüm yolculuğunu iki farklı çalışma alanından incele. Adımlara tıklayarak ayrıntıları gör.</p></div>
    <div class="ls-rebuild-process-shell">
      <div class="ls-rebuild-process-top"><div><span class="ls-rebuild-process-eyebrow">ÖRNEK AKIŞ · 3 ADIM</span><strong>${audience}</strong></div><div class="ls-rebuild-process-tabs" role="group" aria-label="İşleyiş görünümü"><button type="button" data-flow="candidate" aria-pressed="${role === "candidate"}">Aday akışı</button><button type="button" data-flow="manager" aria-pressed="${role === "manager"}">Tesis akışı</button></div></div>
      <div class="ls-rebuild-process-body">
        <ol class="ls-rebuild-process-steps" aria-label="${audience} adımları">${steps.map(([name,description], n) => `<li><button type="button" data-flow-step="${n}" aria-pressed="${n === i}" aria-controls="workflow-detail"><span class="ls-rebuild-process-step-num">${number(n)}</span><span><strong>${name}</strong><small>${description}</small></span>${arrow}</button></li>`).join("")}</ol>
        <article class="ls-rebuild-process-detail" id="workflow-detail" aria-labelledby="workflow-step-title">
          <div class="ls-rebuild-process-progress" aria-hidden="true">${steps.map((_, n) => `<span class="${n <= i ? "is-filled" : ""}"></span>`).join("")}</div>
          <p class="ls-rebuild-process-eyebrow">${audience} <span>·</span> Adım ${number(i)} / 03</p>
          <h3 id="workflow-step-title">${title}</h3><p class="ls-rebuild-process-description">${detail}</p>
          <dl class="ls-rebuild-process-facts">${facts.map(([name,value])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`).join("")}</dl>
          <a class="ls-rebuild-button ls-rebuild-primary" href="${anchor ? "#ilanlar" : paths[role]}"${anchor ? "" : ` data-route="${role}"`}>${action} ${arrow}</a>
        </article>
      </div>
    </div>
  </section>`;
}
