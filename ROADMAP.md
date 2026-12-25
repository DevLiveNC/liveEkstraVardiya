# Yol haritası

1. Platform dahil 00–15 pilot işlevleri için [faz tablosu](docs/liveStaff-progress.md).
2. Pilot sonrası: fiziksel cihaz/QR ve gerçek saha koşullarını yalnız onaylı deneme ortamında, bağımsız güvenlik ve erişilebilirlik kapsamıyla doğrula.
3. Mevzuat, finans ve veri işleme yükümlülükleri için uzman onayı alınmadan gerçek çalışan, banka, SMS, e-posta veya push kullanılmaz.
4. Production veri planı, geri dönüş ve görev ayrımı ayrı yayın onayı gerektirir.

## Pilot sonrası işe alım iyileştirmesi

Aday açılışı ve otel işe alımı: yerel doğrulama tamamlandı. Sonraki yayın adımı korumalı Vercel önizlemesinde oturumlu İK → aday yolculuğu ve fiziksel cihaz kontrolü.

Aşama 1–2 yerel kabul sonrası korumalı önizleme ve aynı commit'in production doğrulaması. Aşama 3'te otel operasyonları ve liveDevelopment platform yönetimi ayrı rol sınırlarında geliştirilecektir.

- Aşama 3: otel dashboard, gerçek filtreler ve izinli acil çağrı. Kalan önerilerin bağımlılık sırası [14 modül matrisinde](docs/development/2026-12-26-hotel-workspace.md).

- Aşama 4: alt landing için görsel/işlevsel CI, ardından önizleme kabulü; onaylı mast ve hero olduğu gibi korunur.

- Aşama 5: birleşik marka/panel deneyimi, tüm mevcut rol yollarında responsive ve etkileşim doğrulaması, sentetik CI görselleri. Üretim değişikliği yalnız kullanıcı onayı ile.
