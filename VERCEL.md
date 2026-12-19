# Korumalı Vercel pilotu

**İki hedef de yalnız örnek veri içindir.** Gerçek kimlik, banka, IBAN, belge veya çalışan bilgisi girmeyin. Tüm ödeme ve e-posta adımları simülasyondur. Yerel akış [README](README.md) içindedir.

| Ayar | Preview | Production |
|---|---|---|
| Git dalı | `pilot/hosting` | `main` |
| `LIVE_STAFF_MODE` | `preview` | `production` |
| Veritabanı | `livestaff_preview` | `livestaff_production` |
| Kurulum onayı (yerel) | `SYNTHETIC_LIVESTAFF_PREVIEW` | `SYNTHETIC_LIVESTAFF_PRODUCTION` |
| İzinli HTTPS adresi | Yalnız bu dağıtımın `VERCEL_URL` değeri | Dağıtımın kendi adresi ve `live-ekstra.vercel.app` |

## Veritabanlarını ayrı hazırlayın

1. **Her hedef için ayrı boş**, bu projeye özel PostgreSQL ve kendi DB rolleri gereklidir. Neon kullanıyorsanız dalları kurulumdan önce boş tabandan ayırın. Başka projelerin verisini ve anahtarlarını kopyalamayın. Her iki DB de `btree_gist` desteklemelidir. Şema sahibi doğrudan bağlanır. Runtime için ayrı, nesne sahibi olmayan kısıtlı rol ve tercihen havuzlu bağlantı kullanın.
2. Yetkili operatör makinesinde Node 24.x ile `npm ci --include=dev --ignore-scripts`. Her hedef için birbirinden bağımsız, kriptografik rastgele üç değer üretin: APP_KEY ve PREVIEW_ACCESS_KEY için 32'şer bayt hex, DEMO_PASSWORD için 20–128 karakter. Değerleri sohbet, kabuk geçmişi, log, ekran görüntüsü, Git veya istemciye taşımayın.
3. Ortam başına yerelde korumalı ve Git dışı **ayrı** ayar dosyası kullanın. Örnek Preview dosyası (.env.preview.setup):
   ```dotenv
   PREVIEW_SETUP_CONFIRM=SYNTHETIC_LIVESTAFF_PREVIEW
   DIRECT_URL=postgresql://USER:PASSWORD@DIRECT_HOST/livestaff_preview?sslmode=verify-full
   APP_KEY=
   DEMO_PASSWORD=
   ```
   Preview'da `npm run setup:preview`; Production için kendi değerleri, tablodaki doğru onay ve DB adıyla `node --env-file=.env.production.setup --import tsx server/preview-setup.ts`. Ana süreçte DATABASE_URL, NODE_ENV=production, VERCEL değişkenleri veya PREVIEW_ACCESS_KEY olmamalı. Kullanıcı adı ve parolayı URL kodlayın. Betik dolu ve işaretsiz bir DB'yi reddeder. İşaret DB adına ve APP_KEY'e bağlıdır, aynı kurulum yeniden çalıştırılırsa mevcut hesaplar ve parolalar sıfırlanmaz. Derleme veya ilk HTTP isteği şema oluşturmaz.
4. İlgili DB'de yalnız o hedefin runtime rolüne izin verin. Aşağıdaki örnekte `ev_runtime` adını kendi **kısıtlı** rolünüzle değiştirin. Rol yönetici olmamalı, diğer hedefe erişmemeli, vault, şema oluşturma veya kimlik işareti yazma yetkisi taşımamalı.
   ```sql
   GRANT USAGE ON SCHEMA public TO ev_runtime;
   GRANT SELECT ON ev_preview_identity, companies, sites, departments, members, accounts, sessions, records, reservations, outbox TO ev_runtime;
   GRANT INSERT ON departments, sessions, records, reservations, outbox TO ev_runtime;
   GRANT UPDATE ON sessions, records, sites, outbox TO ev_runtime;
   GRANT DELETE ON sessions, reservations TO ev_runtime;
   GRANT SELECT(id, sample_name, category, facility_count),
         INSERT(sample_name, category, facility_count), UPDATE(sample_name)
         ON pilot_demo_requests TO ev_runtime;
   GRANT SELECT, INSERT, DELETE ON worker_favorites TO ev_runtime;
   ```

Mevcut sentetik pilotu 00–15 sürümüne yükseltirken önce 002–010 şema adımlarını, sonra [kısıtlı runtime yetkilerini](ops/hosted-pilot-grants.sql) doğrulayın. Dosya kasası ve hesap yönetimine yeni yetki vermeyin; barındırılan pilotta bunlar kapalı kalır.

## Barındırma

- Vercel proje kökü: depo kökü, Framework **Other**, Node **24.x**. Install, Build ve Output Directory ayarlarını elle değiştirmeyin. `vercel.json` kurulum ve `npm run build:vercel` adımlarını belirtir. [Sistem değişkenleri](https://vercel.com/docs/environment-variables/system-environment-variables) açık olmalı. Vercel Deployment Protection'ı koruyun. Aynı ortama ait olmayan dal veya fork'lara sır vermeyin.
- Vercel'de hedef başına dört değişken tanımlayın: `LIVE_STAFF_MODE` (tablodaki değer), `DATABASE_URL` (havuzlu runtime bağlantısı; doğrulamalı TLS, sslmode=verify-full veya require, isteğe bağlı channel_binding), `APP_KEY` (aynı hedefin kurulum anahtarı) ve `PREVIEW_ACCESS_KEY` (hedefin bağımsız erişim anahtarı; Production'da da ad budur). Son üçü hassastır. **DIRECT_URL, DEMO_PASSWORD, PREVIEW_SETUP_CONFIRM ve VITE_ ile başlayan sırları Vercel'e vermeyin.** Eksik veya uyumsuz ayar API'yi açmaz. Hedef değişkeni ve Vercel'in VERCEL_ENV değeri eşleşmelidir. VERCEL_URL yalnız live-ekstra projesinin üretilen adres biçimini kabul eder; kullanıcı isteğinde bu adresin tam eşleşmesi gerekir.
- Değişen ayarları yeni dağıtımla devreye alın. Önce Preview üzerinde kontrol edin. Güvenilir adresi açın. Erişim anahtarını, ardından örnek tesis `kiyi`, kullanıcı `kiyi.hr` ve o DB'nin DEMO_PASSWORD değerini girin. İki alan adı arasında çerez taşınmaz. Üyelik, kayıt, belge, anonimleştirme ve hesap değişikliği barındırılan pilotta kapalıdır.
- Sağlık kontrolü: kilitli `GET /api/access` → `unlocked:false`, kimliksiz `GET /api/health` → 403. Erişim anahtarıyla açıldıktan sonra `/api/health` → 200, oturum olmadan `/api/view` → 401. İşlev testi için [README](README.md) turunu yalnız örnek verilerle uygulayın. Yeni sürümde sorun varsa yanlış DB'yi bağlamayın; aynı hedefte daha önce doğrulanan dağıtıma dönün veya erişimi kapatın.

## Paket ve doğrulama

```sh
npm run lint
npm run typecheck
npm run build:vercel
npm run test:vercel
```

`test:vercel` yerel `.env` ile çalışır (yoksa `npm run init:local`), anahtarları süreçte rastgele değiştirir. Gerçek sağlayıcı bağlantısı açmaz. Vite statik dosyaları ve tek Express Node işlevi [Build Output API v3](https://vercel.com/docs/build-output-api) biçiminde `.vercel/output` altında üretilir. [İşlev yapılandırması](https://vercel.com/docs/build-output-api/primitives) çalışma zamanını ve giriş dosyasını, [yönlendirme yapılandırması](https://vercel.com/docs/build-output-api/configuration) ise /api/* ile /ilan/* ayrımını tanımlar. [Express üzerinde statik dosya kısıtı](https://vercel.com/docs/frameworks/backend/express) nedeniyle sunucu Vercel’de dist klasörünü okumaz.

Vercel'de sunucu dinleyicisi veya arka plan döngüsü başlatılmaz. Vardiya hatırlatma, teklif süre aşımı, yedek liste ve test e-posta yakalayıcısı oturumlu kullanıcının tesisinde POST /api/pulse ile çalışır (panel açılışında ve açık sekme yenilenirken). Kimse oturum açmazsa bekler. [Vercel Cron](https://vercel.com/docs/cron-jobs/quickstart) Preview üzerinde çalışmadığından zamanlayıcı eklenmedi. Hız sınırlama işlev örneği bazındadır; gerçek işletme seviyesinde dağıtık sayaç değildir. Statik giriş kabuğu kişisel veri içermez, API çerezi HttpOnly / Secure / SameSite=Strict, QR tek tesise bağlı ve süreli, sağlık bilgisi bile korumalıdır.

**Kalan sağlayıcı testleri:** Vercel proje bağlantısı ve Deployment Protection, gerçek Preview URL/başlık aktarımı, sağlayıcı TLS havuz davranışı, yetkiler, soğuk başlangıç ve fiziksel cihaz kamerası. Production adı yalnız barındırma ortamını ifade eder, gerçek işletme kullanımı değildir.
