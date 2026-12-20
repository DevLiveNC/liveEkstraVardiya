# liveStaff · otel vardiya pilotu

Tek bir otelin banket operasyonunu başvurudan örnek ödeme sonucuna kadar deneyin. Vardiya teklifini çalışan onaylar. Kapıda görevli, çalışan yerine işlem yapamaz. Ödeme grubunu hazırlayan ve onaylayan hesaplar ayrıdır.

**Yalnızca sentetik pilot.** Bu kod gerçek kişisel veri toplamak, bordro düzenlemek veya para transfer etmek için değildir. Yerel sunucu yalnız 127.0.0.1 üzerinde çalışır; gerçek banka, e-posta sağlayıcısı, ücretli servis veya dışa yayın başlatmaz.

## Anahtarsız Concorde Bafra demosu

Giriş ekranındaki bağlantı, [ayrı bir örnek çalışma alanını](/concorde-demo/) açar. İlan yayımlama, aday olarak başvuru, teklif ve onay, örnek kodla yoklama ve bordro hesaplaması tek sekmede denenebilir. Bu, otelden bağımsız, kurgusal bir ürün demosudur. Gerçek hesap, otel verisi, kamera, ödeme veya mesaj gönderimi yoktur. Sayfa yenilendiğinde veya sıfırlandığında örnek durum baştan başlar.

## Vercel'de korumalı pilot

[Preview ve Production kurulumu, ortam anahtarları ve sınırlar](VERCEL.md). Yalnızca sentetik test ortamı. Vercel paketini yayınlamadan üretmek için bağımlılıkları kurduktan sonra `npm run build:vercel` çalıştırın. Vercel’e otomatik veritabanı kurulumu veya gerçek bankaya erişim yoktur.

## İlk çalıştırma

Node.js 24.x, npm ve Docker Compose v2 gerekir. Başka uygulamaların veritabanlarını kullanmayın.

```sh
npm ci --ignore-scripts
npm run init:local
docker compose up -d --wait
npm run pilot
```

[http://127.0.0.1:4097](http://127.0.0.1:4097) adresini açın. İlk komut bağımlılıkları, Compose yerel PostgreSQL 17 imajını indirir. İkinci komut yerel anahtarları bir defa üretir, mevcut `.env` dosyasının üzerine yazmaz. Parola bu dosyadaki **DEMO_PASSWORD** değeridir. Kimseyle paylaşmayın. Yerel DB portu 55372. Docker yerine ayrı ve boş yerel PostgreSQL 17 veritabanı kullanılabilir: `.env` içindeki `DATABASE_URL` değerini güncelleyin ve Compose adımını atlayın. PostgreSQL rolü `btree_gist` kurabilmeli.

`npm run pilot` sırasıyla migration, sentetik örnekler, istemci derlemesi ve sunucuyu başlatır. Tekrar açılışta `npm start`; kaynak değiştiyse önce `npm run build`. Demo seed yalnız boş veritabanına uygulanır. Eski ilanlar geçtiyse amir yeni talep açar. Sunucuyu Ctrl+C, Compose’u `docker compose stop` ile durdurun. PWA kabuğu manifest ve çevrimdışı bilgilendirme içerir; oturum verileri çevrimdışında saklanmaz. Kamera için gerçek mobil cihazda HTTPS ve kullanıcı izni gerekir. Yerel testte ekran kodunu yapıştırabilirsiniz.

## İlk tur: Kıyı Grand

Tesis kodu **kiyi**. Aynı tarayıcı profilindeki sekmeler ortak oturum kullanır. Farklı tarayıcı profillerini kullanın veya çıkış yapıp rol değiştirin. Güvenlik oturumu açık kalmalıdır.

| Kullanıcı | Rol / işlem |
|---|---|
| kiyi.hr | İK, profil ve belge kontrolü, yayın, teklifler, itiraz |
| kiyi.lead | Banket amiri, talep ve puantaj |
| kiyi.worker | Çalışan; hazır sentetik profil ve test hesabı |
| kiyi.reserve / kiyi.third | Yedek ve ikinci aday |
| kiyi.gate | Kapı, sınırlı QR ve istisna |
| kiyi.prepare | Finans hazırlayan |
| kiyi.approve | Ayrı finans onayı |
| kiyi.admin | Tesis, departman, üyelik, politika, ücret kuralları, geçmiş |
| kiyi.platform | Şirket açılışı; personel belgesi ve finans bilgisi yok |

`tepe` aynı şirkette ikinci tesis; `ada` ayrı şirket. Test kullanıcılarının önekini tesis koduyla değiştirin. Bir çalışanın başka tesise kendi hesabıyla katılması yeni boş profil açar.

1. İK → Genel bakış → Gala servisi → Yayınla. Yeni talepler için amir, birden çok görev ve kontenjan ile taslak açıp onaya gönderir. İK → Vardiyalar → Detay içinde paylaşılabilir ilan bağlantısı vardır.
2. Çalışan → İlanlar → Başvur. Yeni kayıt açarsanız önce profil doldurun, İK → Aday havuzu’nda uygunluk ve belgeleri onaylayın. Resmî bildirimler uygulama tarafından yapılmaz.
3. İK → Başvurular → Teklif ver. Çalışan → Vardiyalarım → Kabul et. Sayfalar arası veri en geç 20 saniyede, sağ üstteki yenile düğmesiyle hemen yenilenir.
4. Güvenlik ayrı oturumda QR göstersin. Çalışan → QR okut → Giriş. Bilgisayarda kiosk ekranındaki **Test kodu / istisna** altından 30 saniyelik kodu kopyalayıp yapıştırın. Çıkış için tekrar QR okut’u seçin ve açıkça onaylayın. Tekrarlanan aynı işlem yön değiştirmez. Gerçek süre için bekleyin: test betiği zamanı yalnız kendi test sürecinde ilerletir.
5. Amir → Canlı puantaj → gerekiyorsa gerekçeli düzeltme → Puantajı onayla. Kapı kesintisinde görevli istisna açar; başka yetkili inceler. Açık itirazı İK yanıtlar.
6. Hazırlayan → Bordro → Dönem oluştur. Planlanan vardiya başlangıcı bu aralıkta olmalı. **Kesinti şablonu** indirin. Gerçek olmayan test değerleriyle CSV’nin her satırındaki iki boş alana örneğin `1000,2500` girin (kuruş; oran önerisi değildir). **Muhasebe içe aktar** ile yükleyin. Kesintisiz satır için de açıkça 0 girin.
7. Onaylayan → Dönemi onayla. Hazırlayan → Ödeme grubu oluştur. Onaylayan → Mutabakat → Grubu onayla. Hazırlayan → Mutabakat → Test CSV → Gönderildi olarak işaretle. Bu aşama ödeme teyidi değildir.
8. **Örnek sonuç** dosyasını indirip **Sonuç yükle** ile tekrar seçin. İsterseniz belirli satırları FAIL yapın. Çalışan → Kazancım → Ödendi / Başarısız / İnceleme. Başarısız satıra yeni gönderim için ayrı onay gerekir. Tam ödenen dönem kilitlenebilir. Sonraki süre değişikliği eski satırı değiştirmez, bağlı fark kaydı açar.

`examples/` şema örnekleri içerir, çalışan referanslar her kurulumda farklıdır. Doğru içe aktarım için ekranın ürettiği dosyayı kullanın. UTF-8, virgül ayracı, başlıklar birebir, tamsayı kuruş, tarih aralıkları başlangıç dahil bitiş hariç. Dosya bankaya gönderilmez.

## Doğrulama

```sh
npm run lint
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

Yerel test veritabanı üzerinde iki betik de kendilerine rastgele, geçici bir şema açıp yalnız o şemayı kaldırır. Önceden kurulmuş Chromium için `CHROMIUM_PATH` tanımlanabilir. Tarayıcı senaryosu gerçek oturumları, yayın ve başvuru düğmelerini, teklifi, ekran QR’ını pikselden çözmeyi, imzalı kodu form üzerinden kullanmayı, indirilen dosyaları ve ödeme sonucunu sınar. Fiziksel telefon kamerası ve banka kanalı simüle edilmez. Görsel çıktılar `test-results/` dizinindedir; depoya girmez.

## Yapı ve işletim

- React + TypeScript + Vite, aynı kaynaktan servis edilen Express API, PostgreSQL. `db/001.sql` anahtarlar, tesise bağlı referanslar, kısmi benzersizlik indeksleri, değişmez olaylar ve çakışma engeli içerir. İşlem başına tesis satırı kilitlenir; çakışan zaman aralıklarını PostgreSQL, son koltuğu uygulama ve benzersiz indeks korur. Aynı hesap başka tesiste de çakışamaz, diğer tesisin ayrıntısı gösterilmez.
- Sunucu zamanı ve UTC; görünüm tesisin IANA saat diliminde. Pilot giriş penceresi başlangıçtan 90 dakika önce ve bitişten 90 dakika sonrasıdır. Kapı gözetimlidir. QR kopyalarının anlık paylaşımı tamamen engellenemez. Konum ve biyometri alınmaz.
- Yetki üyelikten belirlenir. Şifre scrypt, oturum rastgele 256 bit ve HttpOnly/SameSite Strict, süre 8 saat. Kritik işlemler yeniden doğrulama ister. Hesap yalnız TEST ile başlayan yapay değer kabul eder. Hassas veriler AES-256-GCM ile yerel PostgreSQL kasasındadır. Görseller JPEG/PNG, 2 MB, piksel sınırı, yeniden kodlama, 60 saniyelik oturuma özel bağlantı. Kasa harici nesne depolaması veya antivirüs servisi değildir.
- Ücret kuralları teklif anında başlangıca göre seçilir, teyitte sabitlenir. Demo sıfır primle başlar. Yönetici baz puan tanımlar (100 = %1). Bir dakika için etkin öncelik tatil, fazla mesai, gece (21.00–06.00). Mola hesabı örnekte sürenin sonundan düşer. Tutarlar kuruş, pozitif yarımlar yukarı yuvarlanır. Bunlar yerel test varsayımlarıdır; yasal oran veya otel politikası değildir.
- Sağlık kontrolü `GET /api/health`. Uygulama içi bildirim iletileri tekil anahtarlı, yerel e-posta denemeleri `outbox.captured` alanında yakalanır. Yerelde 15 saniyelik iş döngüsü, hata halinde yeniden dener. Kayıtlar istek kimliği ve hata sınıfı içerir; QR, parola, hesap ve ham dosya yazılmaz.
- Yedek: önce yazma trafiğini durdurun. `docker compose exec db pg_dump -U pilot -Fc -f /tmp/pilot.dump pilot`, ardından `docker compose cp db:/tmp/pilot.dump ./pilot.dump`. Dosyayı şifreli saklayın, APP_KEY’i ayrı koruyun. Boş deneme DB’sine geri dönüş: `docker compose exec db createdb -U pilot kontrol`, `docker compose exec db pg_restore -U pilot -d kontrol --exit-on-error /tmp/pilot.dump`. Amaç asıl DB’nin üzerine yazmadan satır sayılarını ve örnek belge çözümünü karşılaştırmak. Anahtar kaybolursa şifreli kayıtlar açılamaz.
- Ürün adı ve işareti `src/tr.ts`; PWA başlıkları `public/app.webmanifest`, `index.html`. Tesis vurgu paleti ve adı şirket ayarındadır. Rol, durum ve navigasyon metinleri ayrıdır; diğer Türkçe içerikler henüz tümüyle dışsallaştırılmadı.

## Canlı pilot öncesi

İşveren modeli, sözleşme, işe giriş/çıkış, çalışma izni ve belge politikasını; vardiya iptali, gece/tatil/mola kurallarını; kesinti doğrulama ve banka dosya sözleşmesini yetkili taraflarla doğrulayın. Örnek adaptörü gerçek transfer için kullanmayın. KVKK, yerel gereklilikler, veri işleme ve barındırma konumu, yasal saklama/istisna süreleri, itirazlar ve yetki matrisi netleşmeli. Anonimleştirme yalnız uygun, bekleme süresi dolan ve operasyon geçmişi olmayan tesis profilleri içindir; finansal geçmişli talepler ek incelemeye kalır.

Fark kaydı açılır ancak sonraki dönem ile otomatik mahsup edilmez. Tam muhasebe/puantaj içe aktarımı yerine pilot kesinti CSV’si vardır. Tesis değişikliği yeni tesis ilanı ve ayrı profil gerektirir. Destek için ayrıcalıklı taklit oturumu yoktur. Belgeler için özel nesne deposu ve tarama, MFA/SSO, otomatik dış e-posta/teslim izleme, bağımsız güvenlik incelemesi, HTTPS, tam cihaz ve erişilebilirlik testi, yedekten dönüş tatbikatı olmadan gerçek veri kullanmayın. API 250 satırlık sayfalar döndürür; pilotta kapsamlı kayıt kümesi işlemde belleğe alınır, birleşik günlük ekranları sayfaları birleştirir. Büyük ölçek için SQL tabanlı filtre, kademeli yükleme ve yük testleri gerekir.

## 00–15 geliştirme paketi

[Faz ve ilerleme kaydı](docs/liveStaff-progress.md) · [Test raporu](docs/liveStaff-test-report.md) · [Son kabul](docs/liveStaff-son-kabul.md) · [Bilinen pilot sınırları](KNOWN_ISSUES.md).

İK ekranından organizasyon, ilan, aday havuzu ve teklif; çalışan ekranından profil, ilan, başvuru, mesaj ve kazanç kullanılabilir. Kayıt/sentetik demo girişinden canlı para veya dış servis çağrısı yapılmaz. Platform ekranı yalnız pilot başvuru, toplu kullanım, paket, sistem duyurusu ve sağlık durumuna erişir; çalışan belgelerine, bordroya veya sohbet içeriğine erişmez. Kurulum sonrası kontroller için [TESTING.md](TESTING.md).
