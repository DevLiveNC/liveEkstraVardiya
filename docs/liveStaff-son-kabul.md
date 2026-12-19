# liveStaff — son pilot kabul raporu

**Kapsam:** DevLiveNC/liveEkstraVardiya, başlangıç commit’i `86c6288`, yerel dal `work/livestaff-fazlar`. Bu rapor sentetik pilotu değerlendirir, canlı yayına onay değildir. [Faz tablosu](liveStaff-progress.md) · [Test kanıtı](liveStaff-test-report.md).

## 1. Çalışan ve tesis
- Gerçek Chromium ve izole PostgreSQL: çalışan kaydı, yarıda devam, rol girişi, ilan ve favori, başvuru geçmişi, İK teklifi, çalışan teyidi, takvim, QR giriş/çıkış, puantaj ve ayrı finans onayı sonrası sentetik dekont.
- PostgreSQL ek senaryoları: ilan araması ve tarih/ücret/departman/iş koşulu filtreleri; tesis üyelik geçişi; yedek, ret/geri çekme, süre ve çakışma; ölçülen mola; CV paylaşımı, dosya sınırları; özel sohbet, okundu ve duyuru tercihi.
- İK ve amir: organizasyon ve çok görev, takvimde gece vardiyası, tekrar/şablon, İK yayını, aday havuzu ve davet, kontenjan ve tarih değişikliği; farklı yetkili istisna onayı; bağımsız hazırlayan/onaylayan ve örnek banka CSV mutabakatı.
- Platform metrikleri isim/finans/belge/sohbet içeriği taşımaz. Şirket, tesis, departman, üyelik sınırı, parola yeniden doğrulama, başvuru ve sistem duyurusu izole veritabanında test edildi.

## 2. Negatif ve eşzamanlı kontroller
- Tesis ve rol sınırı; başkasının başvuru, kariyer, kazanç, dosya ve mesaj kimliği reddedildi.
- Aynı son yer için eşzamanlı kabulde bir atama; tekrar başvuru/kabul ve çakışma; eski takvim sürümü reddi. QR yanlış kapı, imza, süre, sahiplik ve tekrar; kayıt sahteciliği amacıyla değil işlevsel doğrulama.
- Aynı hesabın rol değiştirerek kendi dönemini onaylaması başarısız; hatalı ve yinelenen CSV, FAIL/retry, fark kaydı ve dönem kilidi. Örnek dosya veya «gönderildi», ödeme kanıtı değildir.
- HTTP kaynak başlığı, oturum iptali ve eski oturum, dosya tür/boyut, iç not ve vergi/finans alanı paylaşım sınırları, çevrimdışı QR/mesaj davranışı. Loglar hata sınıfı/iz kimliği taşır; mesaj metni dış adaptöre gitmez.

## 3. Teknik kanıt
- Yerel lint, TypeScript, Vite ve Vercel paket üretimi; 19 PostgreSQL entegrasyonu, 4 UI/rota, 4 Vercel paket/izin testi.
- Yük: 360 ek sentetik vardiya, 120 HTTP okuması, 10 eşzamanlı istemci, p95 53 ms (önceki koşum: 57 ms). Bu tek yerel ölçüm üretim performansı taahhüdü değildir.
- Restore tatbikatı: bağımsız hedef PostgreSQL şemasında 18 tablo ve 474 satır birebir karşılaştırıldı; oturum ve kurtarma kodu aktarılmadı. Gerçek veritabanı/cluster/PITR yedeği uygulanmadı.
- CI iş akışı repo paketine eklendi; GitHub’a push yapılmadığı için GitHub Actions tarafından koşulmuş sayılmaz. Aynı ilgili komutlar yerel izole ortamda çalıştırıldı.
- Yeni SQL: 002/003 ilan ve demo, 004/005 onboarding ve kurtarma, 006 favoriler, 007 kariyer, 008 İK havuzu, 009 iletişim, 010 platform ve indeksler. Bunlar yerel izole DB dışında uygulanmadı.

## 4. Kurulum ve üretim kapıları
1. [README](../README.md) adımları: Node 24, ayrı PostgreSQL 17, `npm ci --ignore-scripts`, `npm run init:local`, Compose ve `npm run pilot`. Kullanıcı adı örnekleri README’de, parola yerel `.env` içindedir.
2. Mevcut repo üzerinde yüklemek için başlangıç commit’i bulunmalı; isteğe bağlı Git bundle kullanımı: `git fetch ./liveStaff-00-15.bundle work/livestaff-fazlar:work/livestaff-fazlar`. Kod ZIP’i tek başına yerel pilot için çalışır.
3. [Korumalı Vercel rehberi](../VERCEL.md): Preview ve Production ayrı veritabanı, anahtar ve hostlar kullanır. Kodda üretim kapıları kapalı tutulmuştur, canlıya hiçbir şey gönderilmedi.
4. Üretim öncesi açık: fiziksel telefon, gerçek kamera ve saha; bağımsız güvenlik/erişilebilirlik incelemesi; mevzuat, banka, gizlilik ve gerçek yedek/PITR planı. Pilot testleri bu onayların yerine geçmez.
