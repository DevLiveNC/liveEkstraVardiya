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
