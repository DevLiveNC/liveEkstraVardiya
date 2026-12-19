import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CalendarDays, ClipboardCheck, QrCode } from "lucide-react";
import { api, Art, Empty, Logo, money, type Obj } from "../../controls";

const catalog = [
  ["kiyi", "Kıyı Grand"],
  ["tepe", "Tepe Suites"],
  ["ada", "Ada Hotel"],
] as const;
const publicPaths = [
  "/",
  "/ilanlar",
  "/calisanlar",
  "/isletmeler",
  "/nasil-calisir",
  "/hakkimizda",
  "/sss",
  "/iletisim",
  "/demo",
];
export const publicPath = (path: string) =>
  publicPaths.includes(path.replace(/\/$/, "") || "/");
const copy: Record<string, [string, string]> = {
  "/calisanlar": [
    "Vardiyanızı seçin, süreci takip edin",
    "Uygun bir ilan bulun, başvurunuzu gönderin ve gelen teklifi inceleyin. Teyit edilen görevler vardiya ekranınıza düşer.",
  ],
  "/isletmeler": [
    "Talebi, kontenjanı ve puantajı birlikte yönetin",
    "Amirin açtığı görevi İK yayımlar. Sonraki adımlar başvuru, teklif ve QR girişinden onaylı puantaja kadar ayrı rollerde ilerler.",
  ],
  "/nasil-calisir": [
    "İlandan puantaja dört adım",
    "İK ilanı yayımlar. Çalışan başvurur ve teklifi teyit eder. Personel kapısında QR ile giriş ve çıkış kaydedilir. Yetkili ekip puantajı inceler.",
  ],
  "/hakkimizda": [
    "liveStaff hakkında",
    "liveDevelopment Software LTD. tarafından geliştirilen, KKTC’deki tesislerin vardiya akışlarını sentetik verilerle denemek için tasarlanmış bir pilot.",
  ],
  "/sss": [
    "Sık sorulan sorular",
    "Bu pilot yalnız örnek veri kullanır. Banka dosyası ödeme değildir; gerçek banka, SMS ve e-posta bağlantısı yoktur.",
  ],
  "/iletisim": [
    "Pilot hakkında bilgi alın",
    "Dışarıya e-posta göndermeden, Demo talebi ekranında sentetik bir işletme senaryosu kaydedebilirsiniz.",
  ],
};

function Demo() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setReceipt("");
    const values = new FormData(event.currentTarget);
    try {
      const result = await api("demo", {
        sampleName: values.get("sampleName"),
        category: values.get("category"),
        facilityCount: Number(values.get("facilityCount")),
      });
      if (!result?.reference) throw Error("Kayıt doğrulanamadı.");
      setReceipt(result.reference);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Talep kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="public-section">
      <h1>Sentetik demo talebi</h1>
      <p>
        Gerçek şirket, ad, telefon veya e-posta eklemeyin. Bu kayıt dışarı
        gönderilmez.
      </p>
      <form className="demo-form" onSubmit={submit} aria-busy={busy}>
        <label>
          Örnek tesis adı
          <input
            name="sampleName"
            required
            pattern="TEST TESIS [0-9]{2,6}"
            maxLength={41}
            placeholder="TEST TESIS 01"
          />
        </label>
        <label>
          İşletme türü
          <select name="category">
            <option value="hotel">Otel</option>
            <option value="restaurant">Restoran</option>
            <option value="event">Organizasyon</option>
            <option value="catering">Catering</option>
            <option value="casino">Casino</option>
          </select>
        </label>
        <label>
          Tesis sayısı
          <input
            name="facilityCount"
            type="number"
            min={1}
            max={20}
            defaultValue={1}
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {receipt && (
          <p role="status">
            Pilot talep kaydedildi. Referans: <code>{receipt}</code>
          </p>
        )}
        <button disabled={busy}>
          {busy ? "Kaydediliyor…" : "Demo talebini kaydet"}
        </button>
      </form>
    </section>
  );
}

function Listings() {
  const [site, setSite] = useState<string>("kiyi");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [next, setNext] = useState<string | null>(null);
  const [rows, setRows] = useState<Obj[]>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    const search = new URLSearchParams({ limit: "12", q: query });
    if (cursor) search.set("after", cursor);
    void api("portal/" + site + "?" + search.toString())
      .then((data) => {
        if (!current) return;
        if (!data || !Array.isArray(data.shifts))
          throw Error("İlanlar doğrulanamadı.");
        setRows(data.shifts);
        setNext(data.next ?? null);
      })
      .catch((e: Error) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [site, query, cursor, revision]);
  function reset() {
    setRows(undefined);
    setError("");
    setNext(null);
    setCursor(null);
  }
  return (
    <section className="public-section">
      <h1>Pilot vardiya ilanları</h1>
      <p>Yalnız yayınlanmış, başvurusu açık sentetik ilanlar gösterilir.</p>
      <form
        className="listing-filter"
        onSubmit={(e) => {
          e.preventDefault();
          reset();
          setQuery(draft.trim());
          setRevision((n) => n + 1);
        }}
      >
        <label>
          Tesis
          <select
            value={site}
            onChange={(e) => {
              reset();
              setSite(e.target.value);
            }}
          >
            {catalog.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Görev veya alan
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={80}
          />
        </label>
        <button>İlan ara</button>
      </form>
      {error ? (
        <div role="alert">
          {error}{" "}
          <button
            className="quiet"
            onClick={() => {
              setError("");
              setRevision((n) => n + 1);
            }}
          >
            Yeniden dene
          </button>
        </div>
      ) : !rows ? (
        <p role="status">İlanlar yükleniyor…</p>
      ) : !rows.length ? (
        <Empty />
      ) : (
        <ul className="public-list">
          {rows.map((r) => (
            <li key={r.id}>
              <div>
                <strong>{r.data.title}</strong>
                <p>
                  {r.data.venue} · {money(r.data.rate)}
                  {r.data.mode === "hour" ? " / saat" : " / vardiya"}
                </p>
              </div>
              <a href={"/ilan/" + site + "/" + r.id}>
                İlanı incele ve giriş yap <ArrowRight />
              </a>
            </li>
          ))}
        </ul>
      )}
      {(cursor || next) && (
        <div className="public-actions">
          {cursor && (
            <button className="quiet" onClick={reset}>
              İlk sayfa
            </button>
          )}
          {next && (
            <button
              onClick={() => {
                setRows(undefined);
                setError("");
                setCursor(next);
                setNext(null);
              }}
            >
              Sonraki ilanlar
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export function Landing({ path, preview }: { path: string; preview: boolean }) {
  const route = path.replace(/\/$/, "") || "/";
  const text = copy[route];
  return (
    <div className="public-pilot">
      <a className="skip" href="#public-main">
        İçeriğe geç
      </a>
      <header className="public-top">
        <a href="/" aria-label="liveStaff ana sayfa">
          <Logo />
        </a>
        <div role="navigation" aria-label="Tanıtım">
          <a href="/ilanlar">İlanlar</a>
          <a href="/calisanlar">Çalışanlar</a>
          <a href="/isletmeler">İşletmeler</a>
          <a href="/giris">Oturum aç</a>
        </div>
      </header>
      <main id="public-main" tabIndex={-1}>
        {route === "/ilanlar" ? (
          <Listings />
        ) : route === "/demo" ? (
          <Demo />
        ) : text ? (
          <section className="public-section">
            <small>liveStaff pilotu</small>
            <h1>{text[0]}</h1>
            <p>{text[1]}</p>
            {route === "/sss" && (
              <>
                <details>
                  <summary>İlana nasıl başvururum?</summary>
                  <p>
                    İlanı açın, doğru tesis hesabıyla giriş yapın ve başvuru
                    eylemini kullanın.
                  </p>
                </details>
                <details>
                  <summary>QR internet olmadan çalışır mı?</summary>
                  <p>Yoklama, sunucu kaydı olmadan başarılı sayılmaz.</p>
                </details>
              </>
            )}
            <div className="public-actions">
              <a
                className="public-primary"
                href={route === "/calisanlar" ? "/ilanlar" : "/demo"}
              >
                {route === "/calisanlar" ? "İlanları gör" : "Demo talebi"}
              </a>
              <a href="/nasil-calisir">Nasıl çalışır?</a>
            </div>
          </section>
        ) : (
          <>
            <section className="public-hero">
              <div>
                <small>KKTC · Erişim kontrollü örnek pilot</small>
                <h1>
                  Her vardiya
                  <br />
                  yerli yerinde.
                </h1>
                <p>
                  Çalışanlar için uygun vardiya, işletmeler için başvurudan
                  puantaja tek akış.
                </p>
                <div className="public-actions">
                  <a className="public-primary" href="/ilanlar">
                    İlanları gör <ArrowRight />
                  </a>
                  <a href="/demo">İşletme demosu</a>
                  <a href="/giris">Pilot girişi</a>
                </div>
              </div>
              <div className="public-art">
                <Art />
              </div>
            </section>
            <section className="public-steps" aria-label="Pilot akışı">
              <a href="/ilanlar">
                <CalendarDays />
                <strong>Başvuru ve teklif</strong>
                <span>Uygun görevi inceleyin, gelen teklifi teyit edin.</span>
              </a>
              <a href="/nasil-calisir">
                <QrCode />
                <strong>Tesis girişinde QR</strong>
                <span>Giriş ve çıkış ayrı ve izlenebilir kayıtlardır.</span>
              </a>
              <a href="/isletmeler">
                <ClipboardCheck />
                <strong>Yetkili onayı</strong>
                <span>Puantaj ve sentetik ödeme onayları farklı rollerde.</span>
              </a>
            </section>
          </>
        )}
      </main>
      <footer className="public-footer">
        <span>liveDevelopment · Yalnız sentetik test verisi</span>
        <div role="navigation" aria-label="Diğer sayfalar">
          <a href="/hakkimizda">Hakkımızda</a>
          <a href="/sss">SSS</a>
          <a href="/iletisim">İletişim</a>
          {!preview && <a href="/kayit">Çalışan kaydı</a>}
        </div>
      </footer>
    </div>
  );
}
