import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  QrCode,
} from "lucide-react";
import { api, CONCORDE_DEMO_PATH, Logo } from "../../controls";
import { PortalSearch, PublicListings } from "./PublicListings";
import "./Landing.css";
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
    "liveDevelopment Software LTD. tarafından geliştirilen, Kuzey Kıbrıs’taki tesislerin vardiya akışlarını sentetik verilerle denemek için tasarlanmış bir pilot.",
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

const steps = [
  {
    icon: CalendarDays,
    title: "İlanı bul",
    body: "Görevi, tesisi ve çalışma saatlerini karşılaştır.",
    href: "/ilanlar",
  },
  {
    icon: ClipboardCheck,
    title: "Başvur ve teklifi incele",
    body: "Tesis hesabınla başvur. Uygun teklifleri onayla.",
    href: "/calisanlar",
  },
  {
    icon: QrCode,
    title: "Vardiyana giriş yap",
    body: "Tesiste QR okut; giriş, mola ve çıkışını takip et.",
    href: "/nasil-calisir",
  },
];

function Home({ privateConcorde = false }: { privateConcorde?: boolean }) {
  return (
    <>
      <section className="staff-hero">
        <div className="staff-hero-copy">
          <small className="staff-kicker">
            <span />{" "}
            {privateConcorde
              ? "BAFRA TURİZM BÖLGESİ · ÖZEL TEST"
              : "KUZEY KIBRIS · OTEL VE ETKİNLİK VARDİYALARI"}
          </small>
          <h1>
            {privateConcorde ? (
              <>
                Concorde <em>Luxury Resort</em>
              </>
            ) : (
              <>
                Her vardiya
                <br />
                <em>yerli yerinde.</em>
              </>
            )}
          </h1>
          <p>
            {privateConcorde
              ? "Bafra–İskele, Kuzey Kıbrıs. İlan, başvuru ve personel kapısı işlemlerini yalnız test verileriyle dene."
              : "Otel ve etkinliklerdeki açık vardiyaları keşfet. Ücreti, saati ve tesisi gör; sana uyan göreve başvur."}
          </p>
          <div className="staff-hero-links">
            <a className="staff-primary" href="/ilanlar">
              İlanları gör <ArrowRight />
            </a>
            <a className="staff-text-link" href="/giris">
              <Building2 /> İşletme girişi
            </a>
          </div>
        </div>
        <figure className="staff-hero-visual">
          <img
            src="/staff-hospitality.svg"
            alt=""
            width="620"
            height="500"
            fetchPriority="high"
          />
          <figcaption>
            <span>01</span> <span>KUZEY KIBRIS / KONAKLAMA &amp; ETKİNLİK</span>
          </figcaption>
        </figure>
        <PortalSearch privateConcorde={privateConcorde} />
      </section>
      <PublicListings compact privateConcorde={privateConcorde} />
      <section className="staff-process" aria-labelledby="process-heading">
        <div>
          <small className="staff-kicker">BAŞVURUDAN TESİSE</small>
          <h2 id="process-heading">Vardiyana üç adım.</h2>
        </div>
        <ol>
          {steps.map(({ icon: Icon, title, body, href }, i) => (
            <li key={title}>
              <span className="staff-step-mark">
                0{i + 1} <Icon aria-hidden="true" />
              </span>
              <a href={href}>
                {title} <ArrowRight aria-hidden="true" />
              </a>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>
      <aside className="staff-hotel-callout" aria-label="İşletmeler için">
        <div>
          <small className="staff-kicker">
            <CheckCircle2 /> İŞLETMELER İÇİN
          </small>
          <h2>Ekibine uygun vardiyayı aç.</h2>
          <p>
            İlan, başvuru, teklif ve puantajı aynı çalışma alanında takip et.
          </p>
        </div>
        <a className="staff-primary" href="/isletmeler">
          İşletme çözümünü gör <ArrowRight />
        </a>
      </aside>
    </>
  );
}

export function Landing({
  path,
  preview,
  privateConcorde = false,
}: {
  path: string;
  preview: boolean;
  privateConcorde?: boolean;
}) {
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
          <a
            href="/ilanlar"
            aria-current={route === "/ilanlar" ? "page" : undefined}
          >
            Vardiya ilanları
          </a>
          <a
            href="/calisanlar"
            aria-current={route === "/calisanlar" ? "page" : undefined}
          >
            Çalışanlar
          </a>
          <a
            href="/isletmeler"
            aria-current={route === "/isletmeler" ? "page" : undefined}
          >
            İşletmeler
          </a>
          {!privateConcorde && (
            <a href={CONCORDE_DEMO_PATH}>Concorde Bafra demosu</a>
          )}
          <a className="staff-signin" href="/giris">
            Oturum aç <ArrowRight />
          </a>
        </div>
      </header>
      <div className="staff-pilot-note">
        <span />{" "}
        {privateConcorde
          ? "Concorde · Özel kabul testi"
          : preview
            ? "Korumalı pilot"
            : "Yerel pilot"}{" "}
        · İlanlar ve işlemler yalnızca test amaçlıdır.
      </div>
      <main id="public-main" tabIndex={-1}>
        {route === "/ilanlar" ? (
          <PublicListings privateConcorde={privateConcorde} />
        ) : route === "/demo" ? (
          privateConcorde ? (
            <Home privateConcorde />
          ) : (
            <Demo />
          )
        ) : text ? (
          <section className="public-section">
            <small>liveStaff pilotu</small>
            <h1>{text[0]}</h1>
            <p>{text[1]}</p>
            {route === "/nasil-calisir" && (
              <ol className="public-flow">
                <li>
                  <span>01</span>
                  <strong>İlan yayımlanır</strong>
                  <p>İK ilanı yayımlar.</p>
                </li>
                <li>
                  <span>02</span>
                  <strong>Başvuru ve teklif</strong>
                  <p>Çalışan başvurur ve teklifi teyit eder.</p>
                </li>
                <li>
                  <span>03</span>
                  <strong>Kapı kaydı</strong>
                  <p>Personel kapısında QR ile giriş ve çıkış kaydedilir.</p>
                </li>
                <li>
                  <span>04</span>
                  <strong>Puantaj incelemesi</strong>
                  <p>Yetkili ekip puantajı inceler.</p>
                </li>
              </ol>
            )}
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
                href={
                  route === "/calisanlar"
                    ? "/ilanlar"
                    : privateConcorde
                      ? "/giris"
                      : "/demo"
                }
              >
                {route === "/calisanlar"
                  ? "İlanları gör"
                  : privateConcorde
                    ? "Özel test girişini aç"
                    : "Demo talebi"}
              </a>
              <a href="/nasil-calisir">Nasıl çalışır?</a>
            </div>
          </section>
        ) : (
          <Home privateConcorde={privateConcorde} />
        )}
      </main>
      <footer className="public-footer">
        <span>
          <Logo /> <small>liveDevelopment Software LTD. · Test ortamı</small>
        </span>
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
