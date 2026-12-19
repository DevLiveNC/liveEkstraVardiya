# Kararlar
- **00 — Geriye uyum:** Çalışan ve tesis eylemleri yeniden yazılmadı. SPA rol yolları, eski ilan adresi ve sunucu izinleri birlikte korundu.
- **00 — SQL listeleme:** Yeni sayfa katmanı mevcut portal API üzerinde. Sunucu yayın, tarih ve tesis filtresinden sonra yalnız izinli alanları döndürür.
- **00 — Test sınırı:** Sadece ayrı local PostgreSQL 17.12 ve sentetik tohum verileri. Uzak DB, banka, SMS/e-posta, GitHub push veya Vercel yayını yok.
- **01 — Erişilebilir gezinme:** Mobil çekmece yerleşik dialog ile açılır, Escape odağı menü düğmesine döndürür; masaüstü yan gezinme değişmedi. QR yalnız ilgili akışlarda görünür, profil alt gezinmede erişilir.
- **02 — Tanıtım ve demo:** Pilot noindex ve barındırma erişim kapısı korunur. İlanların izin listesi ve cursor’ı kullanılır. Demo kaydı gerçek iletişim alanı veya dışa gönderim içermez. Üretim sitesi için canonical/sitemap ancak ayrı izin ve doğru üretim adresiyle belirlenir.
- **03 — Senaryoya özel onboarding:** Taslak yalnız kendi çalışan/tesis oturumundan ve sırasıyla kaydedilir. Son adım mevcut profile İK incelemesi olarak aktarır; beyan doğrulanmış belge sayılmaz.
- **03 — Hesap kurtarma:** Çalışan-only yerel hesabında mevcut parolayla 24 saatlik, tek kullanımlık kod oluşturulur. DB yalnız kod özetini saklar; parola değişikliğinde hesap oturumları iptal olur. E-posta/SMS veya yönetici hesabında kurtarma yok.
- **04 — Çalışan özeti:** Metrikler yalnız oturum kapsamındaki API kayıtlarından türetilir. Ödeme sadece başarılı sentetik banka sonucuyla ödenen gruba girer. QR, sunucunun tesis penceresini kullanır; sunucu kontrolü kaldırılmadı.
- **05 — İlan keşfi:** İş yeri yalnız o anki üyeliğin tesisidir; başka tesise geçiş mevcut üyelik akışından. Ortak fiziksel veriler ve doğrulanmamış deneyim/ücret sağlama iddiası eklenmedi; yemek ve deneyim yalnız ilan formu beyanından gösterilir. Favori gerçek PostgreSQL kaydıdır.

- Faz 06: Başvuru geçmişi; tesis ve sahiplik doğrulandıktan sonra sadece ilgili olay, saat ve kimlik alanlarından oluşur. İç not/inceleyen kişi çıkarılır; geri çekme mevcut tesis işlemi ve yedek akışı ile atomiktir.

- Faz 07: Dijital CV beyanı ile onaylı puantaj açıkça ayrılır. CV özel başlar; İK erişimi yalnız aynı tesisin başvuru kaydı ve çalışan paylaşımı ile verilir. Fotoğraflar mevcut sentetik kasaya girer, başka kullanıcıya açılmaz. Puan tek vardiyaya bağlıdır ve kişinin otomatik elenmesi için kullanılmaz. Değerlendirmeyi yazan İK itirazı sonuçlandıramaz.

- Faz 08: Kurumsal sayaçlar sayfalanmış genel snapshot'tan değil, oturum tesisli ayrı SQL sorgusundan gelir. Departman yöneticisi kendi departmanıyla sınırlıdır. Başvuru sayısı ve temel ücret tahmini yalnız İK; bordro, özel belge ve kimlik bilgileri agregaya girmez. Tesis değiştirme mevcut üyelik ve parola adımını korur.

- Faz 09: İK grubu ve notları ayrı kayıt türünde kalır; genel çalışan görünümüne girmez. Yalnız açık izni olan ve vardiyaya uygun aday davet edilir; davet kabulü otomatik işe alım değildir. Beklenen satır hataları toplu sonuçta görünür, beklenmeyen hata tüm işlemi geri alır. İşletme bütçesi teklifin çalışan görünümünden de çıkarılır.

- Faz 10: Tekrarlar yerel tesis saat diliminde kaydırılır; taslaklar tek işlemde oluşur ve kendiliğinden yayınlanmaz. Mevcut talepler şablon olabilir. Takvim sürüklemesi sunucuya onaydan önce yazmaz; klavye alternatifine aynı onay gider. Eski teyit sürümü silinmez. Kaydetmeden önce sürüm kontrolü yapılır.

- Faz 11: Mola başlangıcı ve bitişi aynı eklenebilir olay kaydına girer; önceki planlama molası yalnız ölçülmüş mola yoksa geçerlidir. Fiziksel kapı kişisi çalışanın yerine QR kaydı açamaz; yalnız gerekçeli istisnaya başvurabilir. Ağ kesildiğinde kiosk eski görseli kaldırır ve konum/biyometri toplamaz.

- Faz 12: Tek hakediş tek durum grubuna girer. Dekont yalnız kullanıcıya ait, test sonucuyla ödenmiş satıra verilir. Bordro döneminin hazırlık hesabı izlenir; aynı hesabın ikinci rolü ayrık yetkili sayılmaz. Ölçülen mola, saat dilimi bazlı prim hesabında kullanılır.

- Faz 13: Konuşma sadece belirli çalışan ve yetkili tesis üyesine açıktır; amir kendi departmanının teyitli vardiyasında yer alabilir. Duyurular izinli tesis üyelerine yalnız uygulama içinde iletilir. Yerel outbox mesaj içeriğini dışarı aktarmaz; yalnız kimliği yakalar, başarısız denemeyi 6 kezle sınırlar ve artan bekleme uygular. Gerçek SMS/e-posta/push adaptörü yoktur.

- Faz 14: Sürüm "rules-1": bildirilen müsait gün +3, vardiya ile eşleşen beceri sözcüğü +2, görünür çakışma yoksa +1. Kişisel/sosyal özellikler, değerlendirme veya itiraz notları kullanılmaz; puan olasılık değildir ve kimseyi otomatik dışlamaz. Yeni tesislerde özellik başlangıçta kapalıdır.

- Faz 15: Platform şirket/tesis toplamlarına ve pilot paketlerine erişir; çalışan düzeyindeki kayıtların genel görünümü SQL sorgusunda kapsam dışı tutulur. PWA yalnız kamuya açık çevrimdışı metni önbelleğe alır. Yük ve restore deneyi sadece sentetik iki şemada çalışır; gerçek yedekleme/PITR planı ayrı üretim kapısıdır.
