# Mimari

liveStaff, React/Vite istemcisi, Express rol API'si ve PostgreSQL 17 kullanan sentetik vardiya pilotudur. [Ayrıntılı domain akışı](docs/architecture.md).

- Oturum şirket/tesis üyeliğine bağlıdır. Worker sadece kendi kayıtları, HR kendi tesisi, lead kendi departmanı; platform sadece toplu kullanım ve yönetim verisi.
- Vardiya teklif/teyit ve ödeme mutasyonları transaction içindedir. Çakışma DB exclusion constraint ile; kapı olayları benzersiz olay anahtarı; test ödeme sonucu kimliği idempotent.
- Duyuru, konuşma ve dosya için ayrı izin sınırları bulunur. Tarayıcı çevrimdışında oturum veya işlem verisi önbelleğe almaz.
- Local Docker ve korumalı, ayrı veri tabanlı Vercel paketleri vardır. [Yayın sınırları](VERCEL.md).
