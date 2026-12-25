# Pilot sınırları

- Fiziksel telefon kamerası ve gerçek QR saha koşulları denenmedi; Chromium'da QR görseli çözüldü ve çevrimdışı hata testi yapıldı.
- Gerçek para, bordro veya yasal oranlar, banka, e-posta, SMS, push ve üretim verisi yoktur.
- Ölçüm, tek yerel PostgreSQL/Chromium koşumuna aittir; gerçek tesis yük kapasitesi veya SLO değildir. Genel görünüm SQL'de rol/tesis/üye kapsamıyla daraltıldı; iş kuralı işlemleri hâlâ tesis kapsamlı veri kümesi kullanır.
- İzole mantıksal restore deneyi, üretim PITR/cluster/şifreli yedeklerin yerine geçmez.
- 00–15 korumalı pilotta yayında; işe alım yenilemesi henüz dağıtılmadı. Açılış ve ilanlar, pilot anahtarı olmadan görünmez. Sentetik ilan tarihi geçtiyse yeni, ileri tarihli test ilanı yayınlanana kadar katalog boş kalabilir. Bağımsız güvenlik, erişilebilirlik ve mevzuat incelemesi üretim öncesi açık kalır.

- Aşama 1–2 yayın adayı henüz Vercel üretim alanına atanmadı. Yerel testler gerçek tesis saha doğrulaması değildir. Fiziksel cihaz, canlı veri ve banka entegrasyonu kapsam dışı.

- Aşama 3: açık Concorde demo hâlâ tek aday ve tarayıcı odası ile sınırlı; fiziksel çok cihazlı yoklama kanıtı değildir. Öneri matrisi/PMS, lojistik ve ekipman modülleri ayrı kabul ister.

- Aşama 4: Bulut Chromium kurulum CDN'i HTTP 403, yerel sistem Chromium ikilisi mevcut değil. Görsel karşılaştırma GitHub CI gerçek Chromium üzerinden; fiziksel iOS/Android ve manuel korumalı önizleme kabulü ayrıca gerekir.

- Aşama 5: Yerel Playwright indirme CDN'i HTTP 403 (önceki Aşama 4'te de). Gerçek Chromium izole GitHub CI ve indirilen sentetik ekran görüntüleriyle doğrulama yapılır. Korumalı Vercel önizlemede pilot DB/anahtar taşınmaz; pilot bazı yolları güvenli şekilde kapalı kalır. Gerçek saha kapasite, fiziksel telefon ve müşteri verisi test kapsamı dışındadır.
