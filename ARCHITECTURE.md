# Mimari

liveStaff, React/Vite istemcisi, Express rol API'si ve PostgreSQL 17 kullanan sentetik vardiya pilotudur. [Ayrıntılı domain akışı](docs/architecture.md).

- Oturum şirket/tesis üyeliğine bağlıdır. Worker sadece kendi kayıtları, HR kendi tesisi, lead kendi departmanı; platform sadece toplu kullanım ve yönetim verisi.
- Vardiya teklif/teyit ve ödeme mutasyonları transaction içindedir. Çakışma DB exclusion constraint ile; kapı olayları benzersiz olay anahtarı; test ödeme sonucu kimliği idempotent.
- Duyuru, konuşma ve dosya için ayrı izin sınırları bulunur. Tarayıcı çevrimdışında oturum veya işlem verisi önbelleğe almaz.
- Local Docker ve korumalı, ayrı veri tabanlı Vercel paketleri vardır. [Yayın sınırları](VERCEL.md).

### Aday keşfi ve işe alım

Açılış ve katalog mevcut tesis kapsamlı `/api/portal/:slug` uçlarını kullanır. Liste filtresi URL'de, giriş bağlantısı açılan ilanı ve tesisi taşır. Otel işe alımı mevcut `request` ve alt `shift` kayıtlarıyla ilerler; sunucu taslak yetkisini, yayın koşulunu ve talep bütçesini doğrular. Önizleme yazma yapmaz, yayın/iletme sonucu gerçek durumu döndürür; yeni tablo ve veri geçişi yoktur.

## Anahtarsız Concorde Bafra demosu

Ortak yayın rotası `/` ve demo yolları statik işe alım kabuğuna; `/pilot` ve `/giris` korumalı React kabuğuna gider. Demo API ayrı Vercel işlevi ve yalnız ona ait şifreli oda çerezi kullanır; pilot DB ve anahtarlarıyla bağlantısı yoktur.

The Concorde local acceptance lane uses a separate database identity and the ordinary role model. QR transactions take a shared site lock and a per-assignment lock, then read scoped events so retries remain atomic without serializing every worker. [Runbook](CONCORDE-STAGING.md).

Aşama 2: Concorde aday UI kendi demo API'sini, React pilot giriş/onboarding aynı /api/login ve /api/act sözleşmelerini kullanır. `src/features/auth/Submission.tsx` yalnız istemci çift gönderim kilididir; sunucu rol ve veri doğrulamalarının yerine geçmez.

Aşama 3: otel çalışma alanı mevcut rol yolu ve hotel-overview API’sini kullanır; toplu çağrı aynı inviteWorker doğrulamasını çağırır, şema veya giriş sınırı değişmez. [Kapsam ve akış](docs/development/2026-12-26-hotel-workspace.md).

Aşama 4: statik Concorde ana sayfa alt vitrini `landing-view.js`, `landing-process.js`, `landing-rebuild.css` ile çizilir. Mevcut `selectLandingJobs` arama sözleşmesi ve `demo.js` oda verisi kullanılır. Yeni API, tablo, dış servis veya yetki yoktur. Önceki header/hero SVG/şekil/marka şeridi HTML'si ve tüm mevcut CSS dosyaları korunmuştur.

Aşama 5, ayrı statik Concorde ve React pilot arayüzlerinin görsel sistemini uyumlaştırır. Uygulama role, tenant ve mevcut API verisine bağlanır; sentetik public demo/korumalı pilot ayrımı ve veritabanı sözleşmeleri değişmez. [Tasarım ve test kapsamı](docs/development/2026-12-26-unified-brand-panels.md).
