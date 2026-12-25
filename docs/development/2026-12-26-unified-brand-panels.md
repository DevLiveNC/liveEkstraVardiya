# Aşama 5 — Birleşik liveStaff marka ve çalışma alanları

## Kullanıcı talebi
Önceki onaylı ana sayfa düzenini ve işlevleri koruyarak site genelinde renk paletini ve dümdüz arka planı yenile; alt landing'de uygulanan UI/UX özenini yönetim ve korumalı pilot panellerinde de uygula.

## Kapsam ve sınırlar
- PR #10 Aşama 4 tabanı: `91a0ebf9f86788964ecee2d1a260f26cff725de4`.
- Onaylı hero üst yapısının yerleşim, metin, logo, şekil, nav, CTA, breakpoint ve etkileşimleri korunur. Renk ve ışıklar bilerek değişir.
- Statik Concorde sentetik demo, ayrı aday ve tesis/İK/kapı alanları; React korumalı pilotun çalışan, tesis İK, departman yetkilisi, kapı, finans hazırlayan, finans onaylayan, tesis admini, platform ve giriş/onboarding yüzeyleri.
- Kullanılan API, oturum/tenant/rol yetki sınırı, ödeme ayrımı, gerçek fonksiyonlar ve veri kapsamı değiştirilmez. Yeni tablo, ücretli servis, banka işlemi veya gerçek veri yoktur. Public demo sadece temsili sentetik oda; korumalı pilot önizleme ayrı anahtar, izole test kimliği gerektirir.

## Görsel yaklaşım
- Ana marka: koyu zeytin-petrol `#163c3a`; metin ve vurgu için yüksek kontrastlı koyu yeşil, kırık beyaz `#f6f4ef`, adaçayı `#dce7de`, sıcak kum `#e6dccc`, bakır vurgu `#9f6a43`. Küçük metinlerde bakır değil koyu kontrastlı eşleniği kullan.
- Geniş yüzeylerde hafif doğal ışık katmanları, yumuşak kâğıt/mermer tonları; veri alanlarında çizgi ve semantik durum, gereksiz kart/gölge/grid yok.
- Bilgi hiyerarşisi gerçek rol, tesis, başlık, tarih/filtre ve sonuçlara dayanır; boş, meşgul, hata, bağlantı kaybı ve klavye odağı görünür.
- Ortak marka yüzeyleri, bileşenler ve mevcut kurum politikası/tenant kimliği ayrıdır; tenant verisi veya roller birbiriyle karışmaz.

## Doğrulama
- Önceki 40 model/DB/guard testi ve izolasyon, gerçek Chromium tam aktör akışları (İK → aday → QR giriş/çıkış → puantaj → iki finans yetkilisi → sentetik sonuç), otel taslak/yayın/departman ve aday profil/başvuru akışları korunur.
- Public demo 320/390/768/1280/1440, eski hero/mast geometrisini eski tüm CSS/JS kaynağıyla 320/390/768/1280/1440/1920'de karşılaştır. Tasarım renkleri ve ambient yüzeyleri değişmiş olmalı.
- Korunan sekiz rolün 320/390/768/1440 ekranları ve public demo/aday/tesis/kapı ekranları CI artefaktlarında tamamen sentetik verilerle kaydedilir. Fiziksel iOS/Android, gerçek saha ağ ve üretim verisi kapsamında değildir.


## Uygulanan frontend
- Statik demo: iki yeni stil katmanı (`hospitality-tokens.css`, `hospitality-ui.css`) ortak token ve ambient tasarımı uygular. Aday vardiya kartları, dinamik kayıt sayıları, ücret/kontenjan alanları, seçili ilana dönüş ve profil; İK/kapı hesap seçimleri ve QR kod makbuzu işlevi daha okunur. Aynı mevcut işlev ve durumlar korunur.
- React pilot: `workspace-design.css` son cascade'de ortak rol sistemi, otel/tenant bağlamı, bağlantı durumu, işlevsel gezinme, sayfa rehberi/tarih, responsive ve gerçek filtre sıfırlama; `Panel` erişilebilir başlıklar, rol bazlı çalışma alanları, kayıt satırları, görev/form/takvim/aday/finans/platform yüzeyleri ve QR çalışma alanı. Tenant politika rengi kimlik işareti olarak ayrılır; marka birincil düğme rengi sabit.
- Varsayılan marka kontrastı: koyu yeşil/kâğıt 11.88:1, muted/kırık beyaz 5.57:1, muted/adaçayı 4.82:1, koyu yeşil/kum 8.89:1, koyu bakır/kâğıt 6.46:1 (WCAG bağıl parlaklık eşitliği; sayfa geneline yönelik tam erişilebilirlik denetimi değildir).

## Yerel doğrulama kaydı
Lint, TypeScript, Vercel artifact build, 11/11 UI ve 6/6 landing model testi başarılı; eski hero HTML segmenti 10.163 byte birebir aynı. Backend/migration/package değişikliği yok. İzole PostgreSQL ve Chromium onayları GitHub CI'da bekleniyor.

- Tarayıcı/PWA tema renkleri de aynı palet; çevrimdışı ekran kendi gömülü stilinde çalışır. Service worker yalnız zaten önbelleğe alınan `/offline.html` için sürüm numarasını v3'e taşır; oturum/API/kişisel veri önbelleğe alınmaz.
