# liveStaff pilot mimarisi

- Vite ve React uygulama kabuğu, Express ile aynı kaynak API, PostgreSQL 17. Yerel süreç sadece loopback. Vercel işlevi yalnız erişim anahtarı geçildikten ve sentetik DB kimliği doğrulandıktan sonra API sunar.
- Giriş/tesis değişiminde yetki DB üyeliğinden gelir. Uygulama yolları yalnız gezinme sunar; API rotalarını yetkilendirmez. `/app` çalışan, `/otel` İK/amir/yönetim, `/kapi` kapı, `/finans` ayrık hazırlayan/onaylayan, `/platform` platform yöneticisi. Eski `/ilan/:tesis/:uuid` açılır; başka tesisin ilanı oturum içindeki çalışanın ekranına taşınmaz.
- UI → API → oturum ve rol/tesis kontrolü → işlem. İK ve amir yalnız ilgili işletme verilerini; amir kendi bölümünü görür. Kapı sınırlı QR/istisna. Çalışan yalnız kendi başvuru, belge ve hakedişini. Platforma belgeler/finans verilmez.
- İşlemler mevcut `Scope`, tesis kilidi, PostgreSQL benzersizlik/çakışma kısıtları ve aynı işlemde `flush` ile korunuyor. `db/001.sql` değişmedi. `db/002.sql` yalnız yayımlanmış ilanlar için sıralı arama indeksi; yalnız izole PostgreSQL’e uygulandı.
- `/api/portal/:slug` yalnız süresi dolmamış, yayımlanmış vardiyalardan izinli alanlar döndürür; arama, sayfa sınırı, zaman+UUID cursor ve birebir ilan filtresi SQL'de. Barındırılan pilotta erişim korumasına tabidir.
- Kapsamlı `/api/view` halen işlem kapsamındaki satırları belleğe alır, bazı ekranlar sayfaları birleştirir. Veri hacmi ve zaman ölçülmeden toplu SQL geçişi yapılmayacak. Faz 15’te kalan yük/indeks borcu. Cihaz kamerası ve banka kanalı doğrulanmadı.
