# Görev durumu

- Fazlar, commit ve kabul kanıtı: [liveStaff ilerleme](docs/liveStaff-progress.md).
- Teknik koşum: [TESTING.md](TESTING.md).
- Sahada henüz yapılmayan bağımsız kontroller: [Bilinen sınırlar](KNOWN_ISSUES.md).

## İşe alım yenilemesi

- [x] Açılıştan yayınlanmış ilana erişim ve girişten sonra ilan devamı.
- [x] İK ve departman amiri yeni talep, önizleme ve rol bazlı yayın/iletme.
- [x] Yerel PostgreSQL, Chromium, UI ve Vercel çıktı testleri.
- [ ] Bu güncellemeyi korumalı Vercel pilotunda yayınla ve canlıda doğrula.

## 23 Aralık Aşama 2
- [x] Aday giriş, hesap oluşturma, örnek profil ve ilan bağlamı; yerel pilot giriş/onboarding ve kurtarma güvenlik sınırları.
- [x] Yerel Vercel çıktısı ve sentetik PostgreSQL, Chromium, güvenlik testleri.
- [ ] Korumalı Vercel önizlemesi → günlükler → üretim → salt okunur kontrol.
- [ ] Aşama 3: tesis ve platform yönetim ekranlarının bağımsız geliştirmesi.

- [x] Aşama 3 rol menüleri, otel dashboard, Concorde yönetim ekranları, filtreler ve toplu örnek davet kodu.
- [ ] CI, korumalı preview ve gerçek telefon kabulü; gerçek tesis/PMS/ödeme ayrı onay gerektirir.

- [x] Aşama 4: dört iş alanı, gerçek ilan panosu/filtreler, işleyiş, aday ve tesis girişleri ve alt bilgi yeniden tasarlandı.
- [x] Yerel lint, typecheck, derleme, altı model testi.
- [x] CI tarayıcı ve önceki üst bölümle piksel/geometri karşılaştırması; önizleme HTTP kontrolü.
- [ ] Kullanıcı önizleme kabulü ve üretim onayı.

- Aşama 5: ortak sıcak/yeşil marka paleti ve ambient arka plan; public landing, aday, tesis, kapı ile React pilot rol ekranlarını kapsamlı yenile.
- Aşama 5: altı genişlikte sabit hero geometri, yeni boya/marka tokenı; sekiz pilot rolü, public demo ve aday/İK/QR/finans regresyonu ile gerçek CI ekranları; kullanıcı önizleme kabulü.
