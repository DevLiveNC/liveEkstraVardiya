# Pilot sınırları

- Fiziksel telefon kamerası ve gerçek QR saha koşulları denenmedi; Chromium'da QR görseli çözüldü ve çevrimdışı hata testi yapıldı.
- Gerçek para, bordro veya yasal oranlar, banka, e-posta, SMS, push ve üretim verisi yoktur.
- Ölçüm, tek yerel PostgreSQL/Chromium koşumuna aittir; gerçek tesis yük kapasitesi veya SLO değildir. Genel görünüm SQL'de rol/tesis/üye kapsamıyla daraltıldı; iş kuralı işlemleri hâlâ tesis kapsamlı veri kümesi kullanır.
- İzole mantıksal restore deneyi, üretim PITR/cluster/şifreli yedeklerin yerine geçmez.
- Canlı yayın ve dış servis onayı verilmedi. Bağımsız güvenlik, erişilebilirlik ve mevzuat incelemesi üretim öncesi açık kalır.
