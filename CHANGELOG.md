# Değişiklik günlüğü

- Concorde Bafra için otelden bağımsız, anahtarsız ve sıfırlanabilir tarayıcı demosu; korumalı pilot aynı kaldı.

## 00–15 sentetik pilot dalı

- 00–05: rol gezinmesi, erişilebilir mobil kabuk, kamu pilotu, çalışan başlangıcı, ilanlar ve favoriler.
- 06–10: başvuru/teklif, dijital CV, tesis yönetimi, aday havuzu ve takvim planlama.
- 11–14: QR mola ve puantaj, sentetik bordro/dekont, özel mesajlaşma ve açıklanabilir öneriler.
- 15: platform toplu veri sınırları, pilot kotası, yerel PWA/CI, yük ve veritabanı geri yükleme deneyi.

## Aday erişimi ve otel işe alımı

- Açılıştan doğrudan vardiya arama; tesis filtresi, aday ilan kartında tarih, saat, ücret ve tesise özel giriş.
- İK ve departman amiri için eylem odaklı işe alım görünümü; gruplu form, tutar ve tarih kontrolleri, taslak ve sunucu önizlemesi.
- Yayın ve onay sonucu gerçek kayıt durumunu gösterir. Pilot kapısı ve SQL şeması değişmedi.

- Private Concorde local acceptance lane, no default credentials, ordinary isolated applicant/HR flows, and concurrent QR receipts with a synthetic load test. See [Concorde runbook](CONCORDE-STAGING.md).

### liveStaff ana sayfa tasarım önizlemesi — ikinci düzenleme

- Temsili vardiya sayfasındaki tekrar eden bant, rozet ve CTA’lar sadeleştirildi; ilan listesi ve aday/tesis adımları düzleştirildi.
- Resmî kaynak görsellerinden oluşturulan, iş ortaklığı iddiası içermeyen KKTC otel seçkisi eklendi.
- GSAP başlık hareketi ve Motion DOM odak/fare tepkileri yalnız ana sayfaya, boşta yüklenen yerel pakete alındı.

### liveStaff ana sayfa — üç yüzeyli önizleme

- Çizimden uyarlanan bağımsız metin, otel seçkisi ve fotoğraf yüzeyleri; küçük ekran için kesilmeyen dikey düzen.
- İşlevsel vardiya arama panosu, görev/saat/kontenjan ayrımı ve aday/tesis adımları.
- GSAP açılışı artık boşta kalma gecikmesine bağlı değil; görsel hareketi belirginleştirirken metin erişilebilir kaldı. Resmî otel iş ortaklığı iddiası, üretim yayını veya veri değişikliği yoktur.

## 2026-12-23 · Aşama 1–2 (yayın adayı)
- Aday işe alım vitrini; gerçek örnek ilan sayımları, aday giriş ve kayıt akışında seçili ilan, profil ve başvuru ilerleme göstergesi.
- Pilot giriş, önizleme anahtarı, kayıt, profil onboarding ve parola kurtarma formlarında tek işlem koruması.
- PostgreSQL şeması ve rol kapsamı değişmedi.

## 2026-12-26 · Otel çalışma alanı (geliştirme)
- Rol bazlı menü, veri odaklı genel bakış, hızlı tarih ve departman filtreleri, finans özeti, Concorde örnek yönetim paneli.
- Başvurusu kapalı vardiya kapasitesi; opt-in kontrollü toplu örnek çağrı ve regresyon testleri.
- SQL göçü ya da gerçek veriye erişim yok; önizleme ve kabul beklenir.

### Aşama 4 · Alt landing yenilemesi (geliştirme dalı)
- İş alanları için özgün görseller, gerçek kontenjan özetleri ve aranabilir ilan çalışma alanı.
- İki taraflı etkileşimli vardiya süreci, ayrı demo girişleri ve kapsamlı alt bilgi.
- Yükleme/hata/yeniden deneme, boş filtre, klavye ve mobil düzen.
- Üst bölüm, otel yönetim ve aday akışları, yetkiler ve veri katmanı korunur.

### Aşama 5 · Birleşik marka ve çalışma alanları (geliştirme dalı)
- Site genelinde sıcak kırık beyaz, adaçayı, koyu zeytin-petrol ve kum odaklı yeni görsel dil; ölçülü ambient derinlik.
- Onaylı ana sayfa üst oranları korunur; public demo ve korumalı role özgü çalışma alanı düzenleri uyumlaştırılır.
- Backend, gerçek veri, rol/tenant ve finans yetki sınırları korunur.
