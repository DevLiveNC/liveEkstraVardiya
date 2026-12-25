# Doğrulama

```sh
npm run lint
npm run typecheck
npm run build:vercel
npm test
npm run test:ui
npm run test:vercel
npm run test:ops
npm run test:browser
```

Tüm DB testleri ayrı PostgreSQL 17 şemaları ve sentetik hesapla çalışır. `test:ops` iki geçici şema oluşturur; göçleri yeniden oynatır; mutabakat verilerini taşır, oturum ve kurtarma kodlarını taşımaz. `test:browser` yerel Chromium gerektirir; ilk kurulum `npx playwright install chromium`, harici tarayıcı için `CHROMIUM_PATH`. Detay: [faz test raporu](docs/liveStaff-test-report.md).

### Aday ve otel işe alımı

`npm run test:recruitment` ayrı Chromium yolculuklarıdır: aday araması, boş durum, filtre sıfırlama ve girişten sonra aynı ilana dönüş (320/390/768/1440 px); otel taslak, doğrulama, yayın önizlemesi, aday bağlantısı ve departman yetkisi (320/390/1440 px). Veritabanına kalıcı kayıt bırakmaz. Son testler yerel sentetik ortamda yapıldı; fiziksel telefon ve dağıtılmış sürüm bu işin test kapsamına girmedi.

## Concorde Bafra tarayıcı demosu

`DEMO_BASE_URL=http://127.0.0.1:4097 CHROMIUM_PATH=/usr/bin/chromium node tests/concorde-demo-browser.mjs`: 320 ve 1280 px; ilan–başvuru–teklif–kabul–yoklama–bordro, yanlış yoklama kodu, reset ve API izolasyonu. Adres Vercel üretim alan adıyla tekrarlanabilir; özel pilot verisi gerekmez.

## Concorde private acceptance

See [reproducible browser and QR load tests](CONCORDE-STAGING.md#reproduce-the-load-test). Counters cover concurrent duplicate receipts, tenant/role rejection, expiry and logout revocation; no real facility network has been tested.

### Ana sayfa görsel düzenleme

`npm run build:vercel` sonrasında `CHROMIUM_PATH=/path/to/chromium DEMO_WIDTHS=320,390,768,1280,1440 node tests/concorde-demo-browser.mjs`: örnek tesis logoları, azaltılmış hareket ve isteğe bağlı paketin varlığı, klavye ile rol değişimi, arama ve filtreler, örnek aday başvurusu/tesis/QR/bordro. Gerçek başvuru veya bordro yapılmaz. Hareket JS'i dev sunucusunda üretim derlemesi yoksa isteğe bağlı olarak devre dışı kalır.

Vitrin logoları sunucudan yerel WebP olarak gelir ve ortaklık beyanı değildir. Varlık kaynakları: [Merit](https://www.merithotels.com/assets/front/img/logo.png), [Chamada](https://chamadahotels.com/uploads/prestige/1783160976795-Chamada-Prestige-beyaz.png), [Concorde](https://www.concordehotels.com/media/mxlendis/concorde-luxury.png), [Elexus](https://elexushotel.com.tr/assets/images/logo_en.png), [Limak](https://www.limakhotels.com/cyprus). GSAP 3.15.1 ve Framer Motion’un DOM paketi Motion 15.0.3 ayrı derlenir; animasyon paketi ~31.5 KB gzip ve ilk HTML/CSS isteğine eklenmez.

#### Üç yüzeyli ana sayfa

Tarayıcı regresyonu üç yüzey geometrisini, gerçek logoların decode edilmesini, klavye odağı ve rol değişimini, varsayılan hareket modunda GSAP tamamlanma durumunu ve azaltılmış harekette JS hareket isteğinin yokluğunu denetler. Hero hiçbir CSS/JS animasyonu bitene kadar gizlenmez. Vardiya akışları mevcut sentetik demo servisinde çalışır; veritabanı şeması ve üretim verisi değişmez.

### Üç parçalı hero oranları

- 320–1920 px aralığında başlık, logo şeridi, fotoğraf ve klavye odaklarını kontrol edin. Masaüstünde iki başlık satırı ve açık logo şeridi korunmalı; dar ekranda yüzeyler alt alta kalmalı.
- Doğrulama: izole Chromium’da 320, 390, 768, 930, 931, 1024, 1280, 1440, 1634 ve 1920 px. Başlık iki satır; fotoğraf ve beş logo yükleniyor; yatay taşma yok. 1440 px’de klavye odağı ve Enter ile ilanlara geçiş doğrulandı. İlan durumu sentetiktir; üretim hesabına işlem gönderilmedi.

### Hero panelleri arasında boşluk ve tam genişlikte otel seçkisi

- İzole Chromium’da 320, 390, 768, 930, 931, 1024, 1280, 1440, 1634 ve 1920 px kontrol edildi. Paneller arasında ölçülen en dar boşluk 11 px; seçki hero genişliğini dolduruyor. Başlık iki satır, beş logo ve fotoğraf yükleniyor, yatay taşma veya sayfa hatası yok. 1440 px’de ilan bağlantısının klavye odağı ve Enter davranışı geçti.
- Görsel kontrol: masaüstü ve 390 px telefon. API sentetik; veritabanı ve üretim sürümü değişmedi.

### Hızlı vardiya keşfi ve ışık katmanları

- Kısayol mevcut ilan filtrelerini kullanır, eski aramayı temizler ve odağı sonuç başlığına taşır. Demo durumu alınamazsa kontroller gösterilmez; mevcut yeniden deneme akışı korunur.
- İzole Chromium: 320, 390, 620, 740, 768, 930, 931, 1239, 1240, 1280, 1440, 1665 ve 1920 px. Hedef boyutu, CTA açıklığı, tıklama, klavye odağı ve filtreli sonuçlar doğrulandı. 503 için yeniden deneme ekranı görünür ve kısayollar gizli. Test verisi sentetiktir, yazma isteği gönderilmedi.

### Merkezi kıvrımlı yüzey ve ana sayfa ışığı

- 320–1920 px aralığında 13 genişlikte izole Chromium ile ana CTA’ların ve üç çalışma alanı kısayolunun tıklanabilirliği, yatay taşma, klavye filtresi ve 503 davranışı kontrol edildi. Masaüstü ve 390 px telefon görselleri incelendi. API yanıtları sentetiktir, yazma isteği gönderilmedi.

### Merkezi yüzeyin sadeleştirilmesi

- Yalnızca orta yüzey değişti. Dar ve geniş ekranda alt kenar aralığını, başlık ve kısayolları, fotoğraf ve logo kuşağının yerleşimini kontrol edin. Klavyeyle seçilen alanın ilgili örnek ilanı listelediğini doğrulayın.

### Editoryal iş alanları, ilan panosu ve işleyiş

- Dört orijinal temsili fotoğraf/nesne çalışması WebP (toplam 122 KB); iş alanı kartları mevcut ilan filtrelerini açar. İlan panosunda Türkçe karakterden bağımsız, birden çok sözcükle arama; vardiya filtresi; örnek ücret ve kontenjan sıralaması; sıfırlama ve görev bilgisi ekleri kontrol edildi.
- İzole Chromium: 320, 390, 620, 740, 768, 930, 1024, 1240, 1440, 1665, 1818 ve 1920 px. Kart→ilan, sonuç odağı, boş durum, doğru ilana bağlantı, aday/tesis adımları ve klavye odağı geçti. Görseller yükleniyor; yatay taşma, sayfa hatası veya yazma isteği yok. Sentetik veri kullanıldı, üretim ve saha veritabanı değişmedi.

### Private acceptance lane integration

The private QR path is exposed only when the new local mode is active. Hosted preview and production keep the existing QR action path and access gate. The React branch for `/pilot` remains intact.

Configuration boundary checks: `node --test tests/concorde-staging-config.ts`. Tests use synthetic settings and never open a database connection.

### Aşama 1–2 aday giriş kontrolleri
`node --test tests/concorde-landing-view.mjs`; kök için `DEMO_WIDTHS=320,390,1280`, doğrudan demo için `DEMO_ENTRY=/concorde-demo/ DEMO_WIDTHS=390` ile mevcut tarayıcı harness. Yerel PostgreSQL 17.12, Chromium çalıştırıldı; girişte yanlış parola, birden fazla gönderimde tek API çağrısı, profilde aktif adım ve odak, aynı ilana elle dönüş ve üretim kilidi sınırları kontrol edildi. Ayrıntı [rapor](docs/development/2026-12-23-stage2-candidate.md).

Aşama 3: npm run test:ui 11 test (rol grupları, kapsam, sıfır payda, demo kayıt filtreleri); tests/pilot.ts toplu davet ve kapanan ilan sayacı; test:recruitment ve concorde-demo-browser CI içinde 320/390/1280 örnek yönetim yolları. Yerel browser CDN erişimi ve PostgreSQL kurulumu mevcut değildi.

### Aşama 4: Alt landing ve sabit hero
- `node --test tests/concorde-landing-view.mjs`: 6 model testi (gerçek örnek sayıları, arama/sıralama, kaynak liste bütünlüğü, güvenli bağlantı, boş durum, yükleme/offline/hata).
- `DEMO_COMPARE_HERO=45f97411d410f6b0a99205c0fc22de5e5a8f2bf9 DEMO_WIDTHS=320,390,768,1280,1440 DEMO_SCREENSHOTS=test-results/landing node tests/concorde-demo-browser.mjs`: GitHub CI; önceki source HTML/JS ile aynı Chromium'da 320, 390, 768, 1280, 1440 ve 1920 px ekranlarda mast/hero geometri ve piksel hash karşılaştırması; kategori, filtre, ücret sıralaması ve boş vardiya, görev detayları, adım odağı, yükleme/hata/yeniden deneme; mevcut aday/İK/QR/bordro ve izolasyon regresyonu. Landing ekranları CI artefaktı olarak kaydedilir. CI #71 başarı: 19 PostgreSQL, 11 UI/model, 4 Vercel guard, 6 landing = 40/40; gerçek Chromium tüm beş genişlikte uçtan uca akış, altı genişlikte eski hero/mast piksel ve geometri birebir; [run](https://github.com/DevLiveNC/liveEkstraVardiya/actions/runs/51859570547).
- Onaylı mast/SVG/hero kaynak segmenti 10.163 byte birebir aynı; SHA256 8fa4747e04fafe6c89e0afed3ef2792ba65f1f74227511d6b3d2ab937b4b1ce2. Hiçbir mevcut üst stil dosyası değişmedi.

### Aşama 5 — Marka yenilemesi ve rol ekranları
- `DEMO_COMPARE_HERO=91a0ebf9f86788964ecee2d1a260f26cff725de4 DEMO_WIDTHS=320,390,768,1280,1440 DEMO_SCREENSHOTS=test-results/landing node tests/concorde-demo-browser.mjs`: önceki HTML/JS ve tüm ilgili CSS'yi gerçek Chromium'da çizerek 320/390/768/1280/1440/1920'de mast/hero geometri birebir korunmalı; hero/mast piksel rengi değişmeli; yeni `--brand-primary: #163c3a` ve ambient katman gerçekten etkin olmalı.
- Public Concorde aday, tesis ve kapı aynı tema tokenı; önceki tam işlev ve rol izolasyonu devam. Protected React pilot sekiz mevcut rolün tema ve ambient doğrulaması, 320/390/768/1440 taşma screenshotları, gerçek işlev regresyonu `npm run test:browser`.
- CI iki artefakt üretir: `public-landing-screenshots` ve `synthetic-role-screenshots`. Yalnız sentetik kayıt; gerçek kullanıcı/otel verisi ve erişim anahtarı kopyalanmaz. CI sonucu henüz bekleniyor.
