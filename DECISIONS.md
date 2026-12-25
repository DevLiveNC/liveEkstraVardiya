# Kararlar

Operasyon, izin, finans, arayüz ve sentetik pilot kararlarının güncel kaydı: [liveStaff karar günlüğü](docs/liveStaff-decisions.md).

- Bu yenileme, yeni bir izin/ilan sistemi açmadan mevcut tesis rolleri, durum geçişleri ve paylaşılan yayın kurallarını kullanır. Korumalı pilotta ilan keşfi pilot anahtarı sonrasında açılır. Sunucu hata gerekçesi döndürür, arayüz bir onay kuyruğuna alınan talebi yayında olarak göstermez.

- 2026-12-23: Aşama 2, mevcut pilot API ve bağımsız Concorde örnek oda API'sini korur; iki ayrı rol/oturum alanının birleştirilmesi ve gerçek veri kullanımı yok. Önceden onaylanmış Aşama 1 hero korunur. Başvuru profil tamamlandıktan sonra kullanıcı tarafından ayrıca gönderilir.

Aşama 3: başvuruların kapatılması vardiya iptali değildir. Kontenjan/maliyet aynı plan kapsamını kullanır. Kamuya açık örnek yönetici ekranına gerçek pilot rolü, ayrı depolama ya da sahte metrik eklenmedi.

- 26.12.2026: Kullanıcı onaylı üst bölümü sabit tutarak alt landing'in yeniden kurulmasını istedi. 45f9741 baz; alt UI için ayrı sınıf ailesi ve tek yeni stil dosyası tercih edildi. Mevcut rol ve ilan durumları değiştirilmez; gerçek otel ortaklığı, anlık doluluk veya ödeme iddiası eklenmez.

- 26.12.2026 Aşama 5: Renk değişimi kullanıcı tarafından açıkça istendiği için önceki hero piksel-eşitlik kriteri yalnız geometri+aynı işlev olarak korunur. Eski kaynak ve bütün ilgili stiller tarayıcıda tekrar çizilerek karşılaştırılır; yeni boya/ambient tokenının etkinliği ayrıca denetlenir. Kapsam frontend; mevcut gerçek ve sentetik kayıtlar ayrıdır.
