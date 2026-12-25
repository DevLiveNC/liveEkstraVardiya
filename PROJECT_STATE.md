# Proje durumu

- Faz 00–15 korumalı, sentetik Vercel pilotunda yayında. Gerçek operasyon modu açık değil.
- Aday açılışı, ilan keşfi, otel işe alım ekranı ve yayın akışı ayrı değişiklik grubunda yerel sentetik testlerle doğrulandı; bu güncelleme henüz dağıtılmadı.
- [Faz tablosu](docs/liveStaff-progress.md) · [Yerel kurulum](README.md) · [Doğrulama](TESTING.md)

- Concorde: database-backed private local acceptance implementation; production authorization, separate infrastructure and physical capacity test remain gates. The public browser demo stays synthetic.

## 23 Aralık geliştirme: Aşama 1–2
Aday giriş/kayıt ve profil, ilan bağlamı ve çift gönderim koruması yerel sentetik ortamda uygulandı. Aşama 1 ve 2 birlikte inceleme/yayın adımına hazırlanıyor; canlı sürüm doğrulanmadan yayımlandı sayılmaz. [Aşama 2 raporu](docs/development/2026-12-23-stage2-candidate.md).

## 26 Aralık: Aşama 3
Otel yönetim çalışma alanı ve Concorde örnek tesis ekranı geliştirme dalında; doğrulama/yayın bilgisi [kapsam raporunda](docs/development/2026-12-26-hotel-workspace.md). PR #8 Aşama 1–2 25 Aralıkta canlı doğrulandı.

Aşama 4 alt landing yenilemesi: 45f9741 üretim temelinden ayrı dalda; yerel lint, typecheck, Vercel derleme ve 6 landing model testi başarılı. GitHub CI #71 tüm 40 test, ops ve gerçek Chromium; alt vitrin 320/390/768/1280/1440, üst bölüm 320/390/768/1280/1440/1920 piksel ve geometri eşleşmesi geçti. Vercel korumalı önizleme statik ve sentetik oda HTTP 200; pilot kapalı 503. Üretim veya veritabanı değiştirilmedi.

Aşama 5: PR #10 üzerinde birleşik marka ve tüm panel UI/UX düzeni geliştiriliyor. Üretim hâlâ Aşama 3 (#9) SHA 45f9741; bu dal için gerçek iş verisi, ödeme veya DB değişikliği yapılmaz. Yeni CI ve önizleme doğrulaması bekleniyor.
