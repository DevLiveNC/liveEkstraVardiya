# Aşama 3 · Otel yönetim çalışma alanı

Temel: PR #8, main 4cec55f7d5e2f3488b9fdc15cae1576ab5bd34a0. Kaynak gereksinim: kullanıcı tarafından sağlanan **liveStaff-Otel-Yonetim-Paneli(1).md** (25 Aralık 2026).

## Kapsam ve sınırlar

- Korumalı pilot: İK, departman amiri, şirket yönetimi, finans hazırlayan/finans onaylayan menülerinde yalnız `tabs[role]` yolları mevcut. Kapı görevlisinin ayrı ekranı, çalışan ve platform rotaları, backend yetkileri, oturum/tesis sınırları, finans görev ayrımı aynen korunur.
- Genel bakış, mevcut `/api/hotel-overview` verisinin aynı kapsamından kontenjan, planlama, öncelik kuyruğu, puantaj ve departman dağılımını gösterir. Bugün/7 gün seçimleri ve özel tarih/departman filtresi vardır. Tarih aralığı sunucu doğrulamasından geçer. Vardiya, başvuru ve puantaj detayları tek günlük tarihi/departmanı taşır; diğer bağlantılar ilgili bölümün tamamını açar. Hata, yeniden deneme, yüklenme ve çevrimdışı son snapshot ayrılır.
- Başvurusu kapatılmış fakat iptal edilmemiş vardiya personel planında kalır; kapasite/teyit ve maliyet paydaları eşleşir. Değişiklik sadece mevcut sorguya, şema ve üretim verisine değil.
- Finans özetinde yalnız mevcut yetki kapsamındaki dönem, grup ve örnek bordro satırları; hazırlayan ve onaylayan işlevler birleşmez.
- İK havuzunda acil çağrı: seçili, profili onaylı ve çağrı izni vermiş en fazla 20 adayın seçilen açık vardiyaya uygulama içi örnek daveti. `bulkInvite` aynı `hrAction("inviteWorker")` yazma hattını ve tüm izin/uygunluk/çift davet kontrollerini kullanır. Karma sonuçlar ayrı gösterilir, aynı kimlik tek işlenir; adayın kabulü atama değil başvuru oluşturur. Dış SMS/e-posta/push yok.
- Açık Concorde Bafra demosunda İK için Genel bakış, İlan yönetimi, Başvurular, Vardiyalar, Canlı yoklama, Örnek bordro. Gerçek demo API durumundan hesaplanan örnek metrikler, görev/konum araması, vardiya/durum filtreleri; görsel hiyerarşi, rol menüsü ve mobil düzen. Kapı QR akışı ayrı kalır. Tek aday/iki saatlik tarayıcı odası değişmez, erişim anahtarı kaldırılmaz (korumalı pilot için). Demo'da gerçek tesisle ilişki, çalışan sayısı veya ödeme garantisi yok.
- Yeni SQL, yeni tablo veya bağımlılık yok. Üretim ortamı/NeonDB/değişkenleri değişmedi.

## 12 temel alan

| Alan | Durum |
|---|---|
| Genel bakış | Yenilendi, sunucu metrikleri/filtre ve rol sınırı. |
| İlan ve organizasyon | Mevcut çok pozisyonlu taslak, bütçe, önizleme ve yayın entegre; anahtar olmadan demo tek örnek ilan. |
| Başvurular | Mevcut liste/Kanban/teklif/yedek/toplu işlem; demo filtre ve durum akışı. |
| Aday havuzu | Mevcut profil/belge/İK notu, favori ve davet; toplu izinli örnek çağrı eklendi. |
| Vardiyalar | Mevcut takvim/listeler ve izinli düzenleme; demo liste/filtre eklendi. |
| Canlı personel | Mevcut pilot puantaj; demo yalnız örnek aday giriş/çıkış durumu okur. |
| QR ve güvenlik | Mevcut ayrı kapı, kısa ömürlü kod, aday onayı ve istisna; değiştirilmedi. |
| Puantaj/inceleme | Mevcut yetkili kontrol, düzeltme, itiraz; girişte öncelik sayıları bağlandı. |
| Finans | Mevcut çift hesap onayı ve test CSV; rol bazlı özet eklendi. |
| Mesajlar | Mevcut uygulama içi mesajlar; dış iletişim yok. |
| Raporlar | Mevcut rol ve departman bazlı rapor sayfası; genel bakış bağlantıları. |
| Tesis ve yetki | Mevcut yönetim/denetim, rol sınırları ve diğer yetkili tesis geçişi. |

## 14 geliştirme önerisi: kapsam matrisi

| # | Öneri | Bu aşamadaki gerçek durum / sonraki kabul |
|---:|---|---|
| 1 | Akıllı personel önerisi | Mevcut kural tabanlı öneri, beceri/müsaitlik/çakışma gerekçeleri; geçmiş performansla yeni sıralama yapılmadı. |
| 2 | Acil personel çağrısı | **Yeni entegre**: opt-in + onaylı profilden en fazla 20 örnek uygulama içi davet; aday seçimi ve karar İK'da. |
| 3 | Otomatik yedek sistemi | Mevcut politika bazlı sıradaki yedeğe süreli teklif; iptal/süre aşımı ve kabulde kontenjan kilidi. Ayrı yeni motor yok. |
| 4 | Personel performans kartı | Mevcut onaylı puantaja bağlı 1–5 değerlendirme, gerekçe, itiraz/farklı inceleyen; çok boyutlu performans kartı ve yeni hesaplama ertelendi. |
| 5 | Favori personeller | Mevcut tesise özel favori, grup ve not; toplu davetle birlikte seçilebilir. |
| 6 | Kısıtlı personel listesi | Ertelendi: gerekçeli, süreli, itiraz edilebilir ayrı kısıt modeli ve yetki incelemesi gerekli. Mevcut uygunluk kontrolleri korunur; kara liste yok. |
| 7 | Servis yönetimi | İlan mevcut servis/buluşma alanını destekler; güzergâh, kapasite ve yolcu kaydı yeni modül, ertelendi. |
| 8 | Yemek yönetimi | Ertelendi: öğün/teslim veri modeli ve mutfak rolü gerekli. |
| 9 | Üniforma ve zimmet | İlan mevcut kıyafet koşulunu destekler; beden/envanter/teslim-iade kaydı ertelendi. |
| 10 | Etkinlik yönetimi | Mevcut organizasyon/çok pozisyonlu aynı departman talebi; departmanlar arası ortak etkinlik nesnesi ertelendi. |
| 11 | Bütçe yönetimi | Mevcut talep bütçesi/yayın önizlemesi engeli ve temel maliyet tahmini var; dönemsel departman bütçe modeli ertelendi. |
| 12 | Otel doluluk entegrasyonu | Ertelendi: otelin yetkili PMS/rezervasyon sağlayıcısı, veri sözleşmesi ve ayrı entegrasyon gerekli; sahte veri kullanılmadı. |
| 13 | Çoklu otel yönetimi | Mevcut erişim izinli tesis/rol değiştirme; merkezi cross-tenant karşılaştırma ertelendi ve yetki tasarımı gerektirir. |
| 14 | Yönetici mobil ekranı | Yeni role dayalı responsive dashboard, öncelik ve işlem bağlantıları; fiziksel telefon saha kabulü ayrıca gerekir. |

## Test ve yayın

Yerel npm ci, ESLint, TypeScript, 11 UI/model testi, Vercel Build Output başarılı. PostgreSQL/izole tarayıcı senaryoları CI üstüne tanımlandı; yerel Chromium indirmesi CDN 403, yerel PostgreSQL yok. Yeni testler: kapatılmış ilan kapasitesi, karma toplu davet/izin/duplicate/tenant, rol yolları, genel bakış ve canlı demo arama/filtre/QR akışı. CI ve preview henüz doğrulanmadan üretim yayını yapılmaz.
