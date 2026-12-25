# Aşama 2 · Aday hesabı, profil ve başvuru deneyimi

Temel: b2f3ae87ee0f1474689f8461f9f32ffe7d024c2b ve önceki Aşama 1 çalışması. Uygulama yalnız örnek veri işler. Açık Concorde Bafra demosu ile korumalı pilot aynı veri deposunu veya oturum çerezini paylaşmaz.

## Tamamlanan geliştirme
- Açık aday ekranı seçilen vardiyayı giriş öncesinde gösterir; örnek hesap oluşturma ve mevcut hesapla giriş ayrı bölümlerdir. Başvuru otomatik yapılmaz.
- Aday hesabındaki gerçek demo başvuru, teklif ve kabul durumları mevcut sunucu verisinden sayılır. Profil formu, eksik profil hatasından ilgili alanı odaklayan eylem ve başarılı kayıttan ilana dönüş eylemi sağlar. Seçim hatada korunur; aday adı/kodu gerçek kişisel bilgi değildir. Kod hata sonrası formda tutulmaz.
- Aday girişi, pilot önizleme kilidi, kayıt, onboarding ve kurtarma işlemleri anlık çift-gönderim kilidi ve engellenmiş form durumu kullanır. Pilot izinleri, mevcut endpoint, sunucu doğrulaması ve tesis/rol ayrımı korunur.
- 4 adımlı pilot profil süreci görünür ilerleme gösterir. Taslak sunucuda kalır ve yeniden yükleme sonrası kaldığı adımdan sürer.
- Dar ekran aday başlığı küçültüldü; form alanları tek sütun, seçim ve durum metinle gösterilir. Renk ve tipografi lacivert/krem sistemini korur. Gerçek başvuru, banka veya e-posta bağlantısı eklenmedi.
- Mevcut HR yayın önizlemesi testinde görünürlük yerine gerçek eyleme hazır olma beklendi; bütçe engeli ve yayın doğrulaması aynı kaldı.

## Veri ve güvenlik
SQL değişikliği yok. Yeni tablo, production DB bağlantısı, ödeme, iletişim veya rol yetkisi yok. Örnek oda sıfırlama mevcut doğrulamayı kullanır; kullanıcı kodları yalnız tarayıcı odasına aittir.

## Test kanıtı
- TypeScript, ESLint, Vercel Build Output tamamlandı.
- 4 mevcut UI/route + 4 aşama 1 unit test, 19 PostgreSQL pilot, 4 Vercel güvenlik/yönlendirme test geçti.
- Local Vercel artifact ve gerçek Chromium: / 320/390/1280, /concorde-demo/ 390; ilan→örnek hesap→eksik profil odağı→profil→aynı ilan→başvuru→İK teklif→yanlış kod→giriş→2 QR istasyonu→örnek bordro→ayrı oda/reset geçti.
- Yerel Chromium aday katalog/aynı ilana dönüş 320/390/768/1440; yanlış parola ve çift gönderimde tek login isteği. Pilot tam yolculuk, kayıt/yeniden yüklenen onboarding, rol ayrımı, iki yetkili ve sentetik ödeme başarılı.
- İzole PostgreSQL 17.12 geri yükleme: 120 istek/10 eşzamanlı/360 örnek vardiya, p95 146 ms, 18 tablo/474 kayıt, oturum geri yüklenmedi. Bu gerçek tesis kapasite ölçümü değildir.
- Korumalı Vercel önizleme ve üretim kontrolü yayın sonrası yapılacak; gerçek tesis, fiziksel QR kameraları ve üretim verisi test edilmedi.

- Otel işe alımı 320/390/1440: bütçe düzeltme, asenkron yayın önizlemesi, yayın, aday bağlantısı, İK ve departman yetkisi geçti. İlk koşuda önizleme henüz yüklenmeden yapılan isEnabled kontrolü başarısızdı; test gerçek eyleme hazır durumu bekleyecek şekilde düzeltildi ve ayrı koşuda geçti.
