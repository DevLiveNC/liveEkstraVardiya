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
