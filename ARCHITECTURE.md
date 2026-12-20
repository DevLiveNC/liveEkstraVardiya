# Mimari

liveStaff, React/Vite istemcisi, Express rol API'si ve PostgreSQL 17 kullanan sentetik vardiya pilotudur. [Ayrıntılı domain akışı](docs/architecture.md).

- Oturum şirket/tesis üyeliğine bağlıdır. Worker sadece kendi kayıtları, HR kendi tesisi, lead kendi departmanı; platform sadece toplu kullanım ve yönetim verisi.
- Vardiya teklif/teyit ve ödeme mutasyonları transaction içindedir. Çakışma DB exclusion constraint ile; kapı olayları benzersiz olay anahtarı; test ödeme sonucu kimliği idempotent.
- Duyuru, konuşma ve dosya için ayrı izin sınırları bulunur. Tarayıcı çevrimdışında oturum veya işlem verisi önbelleğe almaz.
- Local Docker ve korumalı, ayrı veri tabanlı Vercel paketleri vardır. [Yayın sınırları](VERCEL.md).

### Aday keşfi ve işe alım

Açılış ve katalog mevcut tesis kapsamlı `/api/portal/:slug` uçlarını kullanır. Liste filtresi URL'de, giriş bağlantısı açılan ilanı ve tesisi taşır. Otel işe alımı mevcut `request` ve alt `shift` kayıtlarıyla ilerler; sunucu taslak yetkisini, yayın koşulunu ve talep bütçesini doğrular. Önizleme yazma yapmaz, yayın/iletme sonucu gerçek durumu döndürür; yeni tablo ve veri geçişi yoktur.

## Anahtarsız Concorde Bafra demosu

`/concorde-demo/` ayrı statik HTML, CSS ve tarayıcı modülü olarak dağıtılır. Pilot React girişini, oturumunu, API ve veritabanı bağlantısını başlatmaz. Durum yalnız JavaScript belleğinde kalır. Vercel'in pilot CSP ve noindex üstbilgileri uygulanır; mevcut yetki zincirine veya servis işçisine istisna eklenmez.

The Concorde local acceptance lane uses a separate database identity and the ordinary role model. QR transactions take a shared site lock and a per-assignment lock, then read scoped events so retries remain atomic without serializing every worker. [Runbook](CONCORDE-STAGING.md).
