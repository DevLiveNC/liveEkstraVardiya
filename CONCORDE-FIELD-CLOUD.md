# Concorde Bafra · Ayrık bulut saha provası

Bu ortam bağımsız, kurgusal bir liveStaff kabul testidir; otelin yetkili işe alım portalı değildir. Gerçek kişi adı, iletişim bilgisi, iş başvurusu, kimlik/özgeçmiş/dosya, e-posta veya banka bağlantısı yoktur. Mevcut liveStaff ürün demosu ve korumalı pilot değişmez.

## Ayrı altyapı

- Yalnız `feature/concorde-field-cloud` kaynak dalını ayrı Vercel projesinde çalıştırın. Eski projenin ana dalını, erişim anahtarlarını veya veritabanı bağlantısını kullanmayın. Kök sayfa ve aday ilanları davet/önizleme anahtarı istemez. Yönetim tekrar özel saha kodu ister.
- `CONCORDE_FIELD_MODE=1`; `CONCORDE_FIELD_DATABASE_URL` yalnız `livestaff_concorde_field` isimli, ayrı Neon pooled TLS bağlantısı veya yerel test döngüsü; `CONCORDE_FIELD_SECRET` ve `CONCORDE_FIELD_STAFF_KEY` birbirinden farklı, ayrı 32 bayt rastgele değerler (64 hex). Demo/pilot anahtarı ya da bağlantısı geri dönüş olarak okunmaz. Eksik/uyumsuz kurulum 503 ile kapalı kalır.
- Şema için önce ayrı, boş ve doğru isimli veritabanında yöneticinin `db/concorde-field.sql` uygulaması gerekir. Runtime rolüne yalnız `concorde_field` şema kullanımı, tabloları için gereken SELECT/INSERT/UPDATE/DELETE ve identity sequence için USAGE verin. Şema yaratma yetkisi vermeyin. Gerçek pilot veya üretim şemalarında SQL çalıştırmayın.
- Üç test kullanıcı kimliği: İK **Test Yetkilisi** `saha.hr`; bağımsız test cihazları `saha.kapi1` ve `saha.kapi2`. Yetkili QA ekibine saha kodunu güvenli kanaldan iletin. Eski herkese açık örnek hesaplar bu ortamda geçerli değildir. Güvenli cookie ayrı cihazlarda ayrı rol ve istasyon oturumunu taşır.
- Hesaplar ve vakalar yalnız sentetiktir. Sayfalar indekslenmez. Aday kaydı sunucuda en çok 240 hesap, örnek ilan en çok 24 ile sınırlıdır. Kayıt sayısı ve Neon/Vercel kullanımını takip edin. Test bittiğinde onaylı arşiv/retention kararı sonrası ortama erişimi kapatın. Test bitiminde yaşayan gerçek bir iş veya bordro statüsü yoktur.

## Saha kabul testi

1. Cihaz A: ana sayfadan ilanı açın, farklı örnek aday hesabı oluşturun ve üç kurgusal profil alanını seçin. İki adayla aynı ilanı deneyin.
2. Cihaz B: `/concorde-demo/yonetim/` bölümünde `saha.hr` ile giriş yapın, ilanı yayımlayın, adayların profilini/kuyruğu inceleyin ve ayrı ayrı teklif verin. Aynı aday hesabı, oluşturulan örnek kodla başka test cihazında da oturum açabilir.
3. Cihaz C ve D: farklı tarayıcı profillerinde veya cihazlarda `saha.kapi1` ve `saha.kapi2` ile açın. QR ekranları ayrı istasyon numarası taşır ve kısa ömürlü kod yeniler. Cihaz A aday girişinde kamera düğmesine izin verin; Safari/Chromium'da HTTPS kamerayı izinle açar. Tarayıcı kamera iznini vermezse, istasyon ekranındaki test kodunu elle girin. Kod okutmak yalnız alanı doldurur; açıkça **Girişi kaydet** / **Çıkışı kaydet** gereklidir.
4. Aynı aday ve vardiya için aynı yönü iki kez gönderin; yalnız ilk olay işlenir ve iki yanıt da aynı başvuru kaydını işaret eder. Yanlış/eskimiş veya oturumu kapatılmış istasyon kodu reddedilir. İK bordrosunda istasyon 1 giriş/istasyon 2 çıkış benzeri örnek kayıtları ve **Transfer yapılmadı** metnini kontrol edin.
5. Hedef operasyon 17.00–17.15 / 120 temsili çalışan / 2 istasyon. Gerçek otel Wi-Fi, kamera izinleri, telefonlar ve bağlantı kesintisi yalnız sahada ölçülür. Sunucu kaydı doğrulanmadan yoklama tamamlanmış sayılmaz; bağlanamayan cihazlarda fiziksel görevli, test planına uygun ayrı bir kayıt tutar. Bu yapı gerçek işçi veya bordro için kullanılmaz.

## Otomatik doğrulama

`npm run build:vercel`, `npm run typecheck`, `npm run lint`. `tests/concorde-field-cloud.ts` yalnız boş, ayrık loopback PostgreSQL veritabanında `CONCORDE_FIELD_TEST=1` ile açılır; yapılandırılan DB'yi otomatik silmez. `CHROMIUM_PATH` verilirse ayrı tarayıcı context'lerinde aday, İK ve iki istasyon ile gerçek paylaşımlı kayıt doğrulanır. HTTP yük testi iki dalgada aynı anda her işçi için iki tekrar gönderir. Fiziksel kamera izni/optik okutma ve otel ağı ölçümü bu otomasyonda yapılmaz.

## Kapatma / geri alma

Yalnız **ayrık saha** Vercel projesini durdurun veya erişimini kısıtlayın; eski proje, ana dal ve korumalı pilot aynen kalır. Ayrık saha kodunu/anahtarını kendi ayarlarında yenileyin; bu, eski pilot yetkilerini değiştirmez. Oturumları veya kurgusal veriyi temizlemek gerekirse önce işletme onayı ve uygun yedek/saklama kararını alın; üretim hesabında varsayılan silme adımı yoktur.
