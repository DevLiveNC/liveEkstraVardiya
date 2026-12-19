# Test raporu
## Faz 00
- Taban: npm ci --ignore-scripts, lint, typecheck, Vite build geçti; sunucu başlangıç regresyonu 5/5 geçti.
- Değişiklikten sonra lint, typecheck, Vercel yerel paket derlemesi; route 2/2; PostgreSQL 17.12 üzerinde pilot 6/6; Vercel sınır testi 4/4.
- Gerçek Chromium + yerel sentetik API/DB ile İK yayını, başvuru, teklif, QR görselini çözme, giriş/çıkış, puantaj ve ayrı finans onayıyla örnek ödeme sonucu geçti. Fiziksel telefon ve banka testi değil.
- İzole başlangıç çözüldü: Docker yok; loopback PostgreSQL 17.12 ve geçici test şemaları kullanıldı. Vite mevcut Lucide yönerge uyarısı derlemeyi engellemedi.

## Faz 01
- Chromium 320/390/768/1440 px: sekiz rolün mevcut ekranında yatay taşma yok. Çalışan alt menüsündeki beş hedef gezildi; eski QR eylemi dosya/ödeme yolculuğunda korundu.
- Mobil menü klavyeyle açıldı; Escape ile kapandı ve tetikleyiciye odak döndü. Derin bağlantı yeniden yüklemede korundu. 4 örnek ekran görsel olarak incelendi; arka plandaki sayfa mobil modal menü açıkken odağa alınamaz.

## Faz 02
- Yerel korumalı pilot kabuğu: tanıtım, ilan listesi/arama, eski ilan detay bağlantısında tesisle giriş ve sentetik demo talebi Chromium’da doğrulandı (320 px dahil).
- lint, typecheck, Vercel yerel build, 7 PostgreSQL testi, 2 rota testi, 4 Vercel sınır testi ve mevcut uçtan uca akış geçti.
- 003 yalnız PostgreSQL testinde uygulandı; demo POST kaynak kontrolü, yanlış giriş ve tekrar denemede tek satır doğrulandı. Dış bildirim veya üretim yayını yapılmadı.

## Faz 03
- 9 PostgreSQL testi: kayıt sonrası adımı ilerletme, tekrar girişte devam, tesis ve rol sınırları, eksik onay ve adım sırası, İK bekleyen profil, kurtarma kodunun tek kullanımı ve eski oturum iptali.
- 2 rota, 4 Vercel sınır testi, lint, typecheck ve yerel Vercel paket derlemesi geçti. Chromium: /kayit, çalışan başlangıcı, yenileme sonrası ikinci adım, önizleme ve İK teslimi; önceki QR/puantaj/örnek ödeme regresyonu geçti.
- 004/005 ayrı yerel PostgreSQL’de denendi. Barındırılan pilotta yeni çalışan kaydı, onboarding ve parola kurtarma kapalı. Harici kanal kullanılmadı.

## Faz 04
- Çalışan paneli yetkili API snapshot'ından aktif başvuru, açık ilan, yaklaşan vardiya, son bildirim ve profil durumunu gösterir. Takvim özeti ve ilanlar doğrudan çalışır. Tahmini, onaylı ve ödenen tutarları iki kez saymayan hesap ve QR pencere sınırı test edildi.
- 4 UI/rota, 9 izole PostgreSQL ve 4 Vercel sınır testi; lint/typecheck/build; Chromium rol görünümü, onboarding ve QR → örnek ödeme regresyonu geçti. Bağlantı kesilmesi durumunda önbellekteki veri ve kayıt durumu birbirine karıştırılmaz.

## Faz 05
- PostgreSQL: çalışan rol filtresi, tesis/üye favori izolasyonu, tekil kaydetme ve silme, SQL arama, ücret/minimum, yemek ve deneyim filtresi, sıralı cursor. 10/10 toplam.
- Chromium: ilan URL'si, favorinin yeniden yüklemede kalıcılığı, başvuru ve mevcut teklif/QR/örnek ödeme yolu. 4 UI/rota, 4 Vercel sınır testi ve build; lint/typecheck geçti. Fotoğraf veya yemek koşulu eski ilanlar için uydurulmaz.

## Faz 06
- 11/11 PostgreSQL: başvuru sahipliği, farklı rolün erişememesi, izinli geri çekme, eski ve süresi dolan teklifin kabul edilememesi; önceki çakışma, kontenjan yarışı ve tekrar başvuru koruması sürdü.
- Chromium: çalışan başvuru detayı, yeniden yükleme, İK teklifi, bağımsız teklif ekranı, kabul ve gelecek vardiya filtresi; örnek ödeme regresyonu geçti. Başvuru ve takvim mobil ekranları görsel olarak incelendi.
- Geçti: lint, typecheck, yerel Vercel derleme, 4 UI/rota ve 4 Vercel testi. SQL değişikliği yok.

## Faz 07
- 12/12 PostgreSQL: başvuru ve izin kapsamı, diğer tesis/rollerin engellenmesi, dosya tipi/boyutu, eski fotoğraf linkinin iptali, ikinci İK ile gerekçeli itiraz ve doğrulanan puantaj. Test sunucusu her vaka için yeniden açıldı; üretim rate limit gevşetilmedi.
- Chromium: mobil kariyer profili, form, kaydetme ve gerçek CV indirme; İK başvuru ekranında izinli görüş; örnek ödeme regresyonu. Mobil kariyer ekranı görsel olarak incelendi.
- Geçti: lint, typecheck, Vercel yerel build, UI/rota 4, Vercel sınır testi 4. 007 yalnız izole PostgreSQL'e uygulanmıştır.

## Faz 08
- SQL panel metrikleri canlı PostgreSQL fixture kayıtlarıyla karşılaştırıldı; yayın kontenjanı, atama sayımı, ayrı departman, rol ve tesis sınırı. 13/13 PostgreSQL geçti.
- 4 UI/rota, 4 Vercel sınır testi, Chromium, lint, typecheck ve yerel derleme geçti. İK ana paneli 320/1440 px, tarih aralığı, organizasyondan ilan yayını ve örnek ödeme regresyonu doğrulandı. 320 px görünümü görsel olarak incelendi; SQL migration yok.

## Faz 09
- 14/14 PostgreSQL: aday araması ve grup/favori filtresi, İK notu gizliliği, lead/gate/diğer tesis erişim engeli; izinli çalışan davetini kabul ettiğinde yalnız başvuru; karma toplu teklif ve tesis kapsamlı belge onayı.
- Chromium: aday havuzu ve başvuru panosu, İK teklif yolu ve örnek ödeme. İK havuzu ve pano görselleri incelendi. İlk browser koşumunda yenileme ile klavye tetikleme yarıştı; kullanıcı tıklamasıyla yeniden koşum geçti. Klavye ile menü/Escape senaryosu korunuyor.
- Lint, typecheck, yerel build, 4 UI/rota ve 4 Vercel sınır testi geçti. 008 migration yalnız izole PostgreSQL'e uygulandı.

## Faz 10
- 15/15 PostgreSQL: gece vardiyası, haftalık tekrar, çok pozisyon, yayın önizlemesi, tesis/departman yetkisi, değişiklik sürümü, eski sekmeden güncellemenin reddi ve yeni teklif.
- Chromium: gün/hafta/ay takvimi; sürüklendikten sonra geçersiz yeni saat red alır ve vardiya yerinde kalır; başvuru–örnek ödeme regresyonu. Takvim ekranı görsel olarak incelendi. Lint, typecheck, yerel build, 4 UI/rota ve 4 Vercel sınır testi geçti.

## Faz 11
- 16/16 PostgreSQL: imzalı kısa süreli giriş/çıkış, geçersiz/başka tesis/çalışan/kapı, aynı işlemi tekrar etme, açık mola ile çıkış reddi, gerçek mola dakikası, itiraz ve farklı yetkili.
- Chromium: bağlantı kesildiğinde kiosk QR görüntüsü kaldırıldı, geri gelince tazelendi. Sentetik QR görseli çözüldü ve örnek ödeme regresyonu geçti. Fiziksel kamera denenmedi. Çevrimdışı ekran görsel olarak incelendi.
- Lint, typecheck, yerel build, 4 UI/rota ve 4 Vercel sınır testi geçti. SQL değişikliği yok.

## Faz 12
- 16/16 PostgreSQL: ayrı hazırlayan ve onaylayan; aynı hesaba iki rol verilse de kendi dönemini onaylatamaz. Örnek dosya gönderildikten sonra ödenmiş görünmez; kısmi başarı, tekrar, FAIL, fark, kilit, özel dekont ve yanlış kullanıcının reddi geçti.
- Chromium: kazanç özeti ve gerçekten indirilen sentetik dekont; mobil görünüm görsel olarak incelendi. Lint, typecheck, yerel build, 4 UI/rota ve 4 Vercel sınır testi geçti. SQL değişikliği ve gerçek banka işlemi yok.

## Faz 13
- 17/17 PostgreSQL: katılımcı olmayan çalışan ve İK, çapraz tesis ve kapı engeli; yalnız kendi başvuru/vardiya bağlamı; tekrar gönderimde tek mesaj, aranabilir konuşma, okundu, duyuru tercihi ve tek yerel teslim kaydı; yerel adaptör başarısız olunca zamanlanmış tekrar. 009 yalnız izole PostgreSQL'e uygulandı.
- Chromium: çalışan derin bağlantısı, çevrimdışı gönderimin engeli ve taslağın korunması, tekrar bağlanma ve başvurudan örnek ödemeye regresyon. Mesaj ekranı görsel incelendi. Lint, typecheck, yerel build, 4 UI/rota ve 4 Vercel sınır testi geçti.

## Faz 14
- 18/18 PostgreSQL: müsaitlik ve beceri puanı, açıklama, düşük veri bayrağı, rota ve maliyet kapsamı, kapalı özellik, birim/tesis izolasyonu ve öneri sonrası kayıtlarda otomatik değişiklik olmaması.
- Chromium: çalışan ana ekranında gerçek test verisi önerileri ve düşük veri işareti; mevcut uçtan uca yol. Lint, typecheck, yerel build, 4 UI/rota ve 4 Vercel sınır testi geçti. SQL değişikliği yok.

## Faz 15
- Son koşum: lint, typecheck, Vite ve Vercel Build Output; 19/19 PostgreSQL, 4/4 UI/rota, 4/4 Vercel, Chromium uçtan uca. 320/390/768/1440 px, 8 rol; klavye menüsü, PWA çevrimdışı ekran ve sadece kamu fallback önbelleği, platform sınırları doğrulandı.
- `npm run test:ops`: 360 ek sentetik vardiya; 120 HTTP okuması, 10 eşzamanlı, p95 53 ms (önceki 57 ms). 18 tabloda 474 satır iki bağımsız şemada birebir restore edildi, oturum/kurtarma kodu aktarılmadı.
- 010 sadece izole PostgreSQL'e uygulandı. Görsel incelemede boş platform teslim sayaçlarının SQL takma adı düzeltildi ve tam koşum tekrar geçti. CI dosyası eklendi fakat uzaktan tetiklenmedi. [Son kabul](liveStaff-son-kabul.md) · [Değişen dosyalar](liveStaff-dosya-listesi.md).
