# Aşama 1 · Açık demo landing deneyimi

**Temel:** b2f3ae87ee0f1474689f8461f9f32ffe7d024c2b. Kapsam: yalnız Concorde Bafra bağımsız demo alım vitrini; gerçek işe alım veya iş ortaklığı iddiası yok.

## Kararlar
- Önceden onaylanan heykelimsi hero, görsel dosyaları, Türkçe metin ve pilot/ürün demo ayrımı değiştirilmedi.
- Dört çalışma alanı artık geniş ekranda dengeli 2×2 editorial düzen, dar ekranda okunabilir tek sütun ve mevcut görseller. Kart sayıları filtre bağımsız, örnek ilan havuzundan hesaplanır; boş alan da görünür.
- İlan panosu toplam ilan, belirtilen kontenjan ve ilanı bulunan alanı ayrı gösterir. Bunlar temsili senaryo verileri; gerçek iş veya aday sayısı değildir. Arama/filtre seçenekleri ve seçilen ilan kimliği korundu.
- Aday/tesis işleyişinde mevcut adım kontrolleri yanında erişilebilir metinsel adım sayısı korunarak görsel ilerleme göstergesi eklendi.
- API, veri, kimlik doğrulama, veritabanı ve Vercel yönlendirmeleri aynı kaldı. Aday ve tesis izinleri birleştirilmedi.

## Kabul ve test
- 4 yeni Node testi: doğru toplamlar, arama/filtre/sıralama, seçilen ilan bağlantısı ve HTML kaçışı, süreç göstergesi.
- Mevcut `npm run lint`, `npm run typecheck`, `npm run test:ui` (4 test) ve `npm run build:vercel` başarıyla tamamlandı.
- Vercel artefakt yönlendirmeleri ve sentetik HTTP/Chromium senaryosu `tests/concorde-demo-browser.mjs` ile doğrulanacak. Korumalı pilot değişikliği yok.
- Sürüm yükseltmeden önce korunmuş preview'da hem kök `/` hem `/concorde-demo/` doğrulanmalı. Üretim ortamında yalnız salt okunur kontrol.
- Senior Frontend, Code Reviewer (universal + JS/TS) kaynakları sabit commit 40b19f35… üzerinden incelendi; yeni bağımlılık yüklenmedi.
