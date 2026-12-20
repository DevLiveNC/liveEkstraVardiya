# Concorde Bafra · anahtarsız ürün demosu

Bu yüzey bağımsız, kurgusal bir liveStaff ürün turudur. Concorde Luxury Resort tarafından işletilen veya onaylanmış bir işe alım portalı değildir. Gerçek kişi adı, iletişim bilgisi, CV, banka hesabı ve iş başvurusu kabul etmez.

## İki ayrı giriş

- **İlanlar:** `/` ve `/concorde-demo/` anahtar ve oturum olmadan örnek ilanları gösterir.
- **Aday:** `/concorde-demo/aday/` misafire otomatik üretilen örnek aday kodu verir. Bu kodu saklayıp aynı tarayıcıda tekrar giriş yapılabilir. Örnek departman tercihi, temsili deneyim ve vardiya uygunluğu alanları doldurulup aday giriş yapmadan başvuru kabul edilmez. Kişisel bilgi girmeye açık alan yoktur; İK yalnız başvuruya eklenen temsili seçimleri görür.
- **Yönetim:** `/concorde-demo/yonetim/` ayrı örnek İK ve kapı oturumu sunar. Demo İK yetkilisi **Test Yetkilisi**. Ekrandaki hazır hesaplar yalnız bu ürün turunda geçerlidir; gerçek veya korumalı pilot hesabı değillerdir.
- **Eski pilot:** `/pilot` ve `/giris` ayrı kalır. Önizleme anahtarı, rol sistemi ve mevcut `/api/*` koruması değişmez.

## Örnek tur

1. İK hesabıyla ilan açın; aynı tarayıcıda aday alanına geçip örnek hesap oluşturun, profilini hazırlayın ve başvurun.
2. İK ekranından başvuruyu inceleyip teklif gönderin. Aday hesabınızla yeniden giriş yapıp teklifi kabul edin.
3. Kapı hesabıyla iki örnek istasyondan birini seçin. Üretilen kısa ömürlü QR, test koduna karşılık gelir. Kodu aday alanına taşıyın, aday oturumuyla giriş ve çıkışı onaylayın. Her doğrulama API'de yapılır.
4. İK ekranında örnek bordroyu hesaplayın. Hesaplanan tutar hiçbir kuruma veya bankaya gitmez.
5. Odayı sıfırlamak seçtiğiniz tarayıcıdaki örnek hesabı, ilanları ve işlemleri siler.

## Güvenlik ve test kapsamı

- Dağıtım ortamına **ayrı** `CONCORDE_DEMO_SECRET` tanımlanır: 32 rastgele bayt, 64 hexadecimal karakter. Korumalı pilot veya başka anahtar tekrar kullanılamaz. Değer yoksa demo API kapalı kalır (503).
- `/concorde-demo-api/*` ayrı işlevdir; pilot veritabanına veya eski pilot erişim anahtarına bağlanmaz. Bir tarayıcıya ait iki saatlik sentetik durum şifreli HttpOnly çerezde taşınır. İstekler aynı kaynak, rol ve durum kontrolünden geçer; üzerine yazma riski nedeniyle aynı odayı eşzamanlı sekmelerden çalıştırmayın. Örnek ilerleme diğer tarayıcıya veya cihaza paylaşılmaz.
- Tüm örnek başvuru, teklif ve QR geçişleri sunucuda doğrulanır. Fiziksel telefon kamerası ve birden fazla cihaz aynı vardiyada bu sürümün kabul kapsamı değildir. 17.00–17.15 / 120 temsili çalışan / 2 nokta bir senaryo, canlı tesis kapasitesi ölçümü değildir.
- Çok cihazlı saha provası için özel HTTPS giriş ağı, boş ve yalnız sentetik veriye ayrılmış bir depo, ayrı kimlik bilgileri ve sunucu tarafı sürüm kilidi gerekir. İlk seçenek, mevcut yerel kabul PR'ını ayrık PostgreSQL veritabanı üzerinde kapalı ağda tutup, yetkili dahili TLS erişiminden iki QR cihazıyla denemektir. İkinci seçenek ayrı bir bulut demo deposudur; hesap/maliyet onayı olmadan oluşturulmaz. Mevcut pilot veritabanına geri düşme yoktur. Telefon, harici çevrimdışı kayıt ve gerçek izin/İK süreçleri ancak ayrı saha provasında ölçülür.
- `npm run build:vercel` ardından `CHROMIUM_PATH=/path/to/chromium node tests/concorde-demo-browser.mjs`: 320 ve 1280 px gerçek derleme, kamuya açık ilan listesi, aday/İK/kapı/örnek bordro, ayrı ziyaretçi odası, kötü amaçlı alan/cross-origin reddi, anahtarsız demo ve eski pilot rota ayrımı. Bu otomasyonun veritabanı yoktur.
