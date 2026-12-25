# Arayüz sistemi

Türkçe ve mobil öncelikli. Manrope, koyu mavi metin, petrol vurgu, kırık beyaz zemin; tipografi ve renkler `src/style.css` üzerinden. `Panel`, `Line`, `Badge`, `Field`, `Sheet` ve navigasyon bileşenleri paylaşılır. Durum metinle de gösterilir; yalnız renge bağlı değildir. Düşük hareket ayarı, görünür klavye odağı ve modal kapanış/odak dönüşü korunur. Küçük ekranlarda tablolarda yalnız kendi kabı kayabilir. Bekleme, bağlantı kaybı ve boş durum gerçek verilerden ayrılır.

Aday ekranında kırık beyaz/petrol, konaklama çizimi ve geniş arama; otel ekranında aynı renklerle iş odaklı yoğunluk ve açık yayın durumları kullanılır. Formlar dar ekranda tek sütuna iner. Katalog filtreleri bağlantıyla paylaşılır ve rol uygulamasının gövde gezinmesinden izoledir.

Aday giriş yüzeyi: aynı lacivert/krem renkler, 44 px dokunma hedefleri, görünür adımlar; 720 px altında tek sütun ve kompakt tesis özeti. Hata, meşgul ve kaydedilmiş profil durumları metinle gösterilir.

Aşama 3: otel yönetimi planlama, işlem öncelikleri, operasyon ve departman özetini ayrı anlamlı bloklara ayırır. Tek tip veri etiketleri, kontrollü filtre, 320 px düzen, görünür odak ve azaltılmış hareket korunur.

Aşama 4: onaylı ana sayfa üst bölümü değişmez. Vitrinin altı dört özgün nesne görselinin büyük sergileme yüzeyleri, görev kartları, masaüstü yan filtre paneli ve mobil akış, aday/tesis adım gezgini, ayrı giriş çağrıları ile yenilenir. Yeni `landing-rebuild.css` yalnız `ls-rebuild*` sınıflarında çalışır; lacivert, sıcak kırık beyaz ve mavi-gri alanların kontrastı korunur. Tüm etkileşimli hedefler 44 px veya üzeri; odak, azaltılmış hareket ve yükleme/boş/hata durumu ayrı ele alınır.

## Aşama 5 — Ortak butik otel marka kimliği
Aşama 4 oran/hiyerarşi korunurken eski mavi palet ve düz zemin yeni sıcak kırık beyaz, koyu zeytin-petrol `#163c3a`, adaçayı, sıcak kum ve ölçülü bakır tonuyla değiştirilir. Arka plan düşük yoğunluklu ambient ışık katmanları; işlevli veri yüzeyleri okunur ve kontrastlıdır. Aynı renk sistemi public Concorde, aday/tesis/kapı ve korumalı React pilot rol yüzeylerine uygulanır. Eski hero geometrisi sabit, boya rengi bilinçli değişir.
