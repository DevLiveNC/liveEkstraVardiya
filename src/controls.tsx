import { legacyListing } from "./routes";
import { useSubmission } from "./features/auth/Submission";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DateTime } from "luxon";
import { ArrowRight, ChevronRight, Clock3, MapPin, ShieldCheck, X, Inbox } from "lucide-react";
import { brand, states } from "./tr";
export type Obj = Record<string, any>;
export const money = (n: number) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("tr-TR", {
        currency: "TRY",
        style: "currency",
        maximumFractionDigits: n % 100 ? 2 : 0,
        minimumFractionDigits: n % 100 ? 2 : 0,
      }).format(n / 100);
export let zone = "Asia/Nicosia";
export function useZone(z: string) {
  zone = z;
}
export const dt = (n: number | string) =>
  DateTime.fromMillis(typeof n === "number" ? n : Date.parse(n), {
    zone,
  }).setLocale("tr");
export const at = (n: number | string, fmt = "dd LLL · HH:mm") =>
  n ? dt(n).toFormat(fmt) : "—";
export const local = (t: number) => at(t, "yyyy-MM-dd'T'HH:mm");
export const when = (d: Obj) =>
  at(d.start) +
  " – " +
  at(d.end, at(d.start, "dd") === at(d.end, "dd") ? "HH:mm" : "dd LLL HH:mm");
export function Logo() {
  return (
    <div className="logo">
      <img alt="" src={brand.icon} />
      {brand.name}
    </div>
  );
}
export async function api(path: string, b?: Obj) {
  const scan = path === "qr";
  const res = await fetch("/api/" + path, {
    method: b ? "POST" : "GET",
    body: b ? JSON.stringify(b) : undefined,
    headers: { "Content-Type": "application/json", "X-Pilot": "1" },
    ...(scan ? { signal: AbortSignal.timeout(18000) } : {}),
  }).catch((error: unknown) => {
    if (scan)
      throw Error(
        "Sunucu onayı alınamadı. Bu ekranda aynı işlemi tekrar deneyin; önceki kayıt yinelenmez.",
      );
    throw error;
  });
  if (res.status === 401 && path !== "login") return null;
  const data = await res.json().catch(() => ({
    error: "Bağlantı kurulamadı. Biraz sonra tekrar deneyin.",
  }));
  if (data.locked) location.reload();
  if (!res.ok) throw Error(data.error);
  return data;
}
export function Art() {
  return (
    <svg
      className="art"
      viewBox="0 0 400 180"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
    >
      <circle cx="270" cy="69" r="44" fill="#f3c488" stroke="none" />
      <path d="M1 123L55 103 110 116 185 72 224 87 289 66 380 96 400 92M0 130H400" />
      <g fill="#e1efe9">
        <path d="M80 132V72L202 29 330 72V132M80 72H330M80 86H330M80 119H330" />
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d={"M" + (88 + i * 24) + " 119V102a9 9 0 0 1 18 0v17z"}
          />
        ))}
      </g>
      <g strokeWidth="2">
        <path d="M205 72V15l20 6-20 7M80 72L205 24 330 72M60 132H353M52 136H363" />
      </g>
      {Array.from({ length: 4 }, (_, j) => (
        <path
          className="tide"
          key={j}
          d={"M2 " + (145 + j * 8) + "q10 -4 20 0" + "t20 0".repeat(19)}
        />
      ))}
      <path d="M344 48q8 -6 15 3q2 -8 12 -7M314 24q6 -3 10 5q5 -7 12 -2" />
    </svg>
  );
}
export function Badge({ state }: { state: string }) {
  return <span className={"badge " + state}>{states[state] ?? state}</span>;
}
export function Empty({
  children = "Henüz kayıt yok.",
}: {
  children?: ReactNode;
}) {
  return <p className="empty"><Inbox aria-hidden="true" /><span>{children}</span></p>;
}
export function Field({
  label,
  name,
  type = "text",
  value,
  options,
  required = true,
  ...props
}: any) {
  return (
    <label>
      {label}
      {options ? (
        <select name={name} defaultValue={value} required={required}>
          {Object.entries(options).map(([v, t]) => (
            <option key={v} value={v}>
              {String(t)}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea
          required={required}
          name={name}
          defaultValue={value}
          {...props}
        />
      ) : (
        <input
          required={required}
          type={type}
          name={name}
          defaultValue={value}
          {...props}
        />
      )}
    </label>
  );
}
export function Sheet({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button
          aria-label="Kapat"
          type="button"
          className="icon"
          onClick={close}
        >
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function ShiftInfo({ d }: { d: Obj }) {
  return (
    <>
      <div className="story">
        <Art />
        <small>VARDİYA</small>
        <h2>{d.title}</h2>
        <p>
          <Clock3 />
          {when(d)}
        </p>
        <p>
          <MapPin />
          {d.venue}
        </p>
      </div>
      <dl>
        {Object.entries({
          Ücret: money(d.rate) + (d.mode === "hour" ? " / saat" : " / vardiya"),
          Mola: d.break + " dk",
          Kıyafet: d.dress,
          Servis: d.shuttle,
          Yemek:
            d.meal === true
              ? "Sağlanır"
              : d.meal === false
                ? "Sağlanmaz"
                : "Belirtilmedi",
          Deneyim:
            d.experience === "entry"
              ? "İlk vardiyaya açık"
              : d.experience === "experienced"
                ? "Deneyim isteniyor"
                : "Belirtilmedi",
          Buluşma: d.meeting,
          Belge: d.document || "Tesis politikasına göre",
          "İptal ve koşullar": d.terms,
          "Son başvuru": at(d.deadline),
        }).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
export const CONCORDE_DEMO_PATH = "/concorde-demo/";

function ConcordeDemoLink() {
  return (
    <a className="concorde-demo-link" href={CONCORDE_DEMO_PATH}>
      Concorde Bafra ilan ve yönetim demosu <ArrowRight size={16} aria-hidden />
    </a>
  );
}

export function Login({
  onLogin,
  preview,
  privateConcorde = false,
}: {
  onLogin: () => void | Promise<void>;
  preview: boolean;
  privateConcorde?: boolean;
}) {
  const target = legacyListing(location.pathname);
  const [slug, setSlug] = useState(
    privateConcorde ? "concorde" : (target?.site ?? "kiyi"),
  );
  const [error, setError] = useState("");
  const { busy, submit } = useSubmission();
  const [register, setRegister] = useState(
    !preview && location.pathname === "/kayit",
  );
  const [listing, setListing] = useState<Obj>();
  const [listingState, setListingState] = useState<
    "loading" | "ready" | "missing" | "error"
  >("loading");
  const [listingRevision, refreshListing] = useState(0);
  useEffect(() => {
    let current = true;
    setListing(undefined);
    setListingState("loading");
    if (target && slug === target.site)
      api("portal/" + encodeURIComponent(slug) + "?listing=" + target.id)
        .then((r) => {
          if (!current) return;
          const detail = r?.shifts[0]?.data;
          setListing(detail);
          setListingState(detail ? "ready" : "missing");
        })
        .catch(() => {
          if (current) setListingState("error");
        });
    return () => {
      current = false;
    };
  }, [slug, listingRevision]);
  return (
    <section className="login">
      <div className="canvas">
        <Logo />
        {target && (
          <a
            className="job-link"
            href={"/ilanlar?tesis=" + encodeURIComponent(target.site)}
          >
            ‹ İlanlara dön
          </a>
        )}
        {target && slug !== target.site ? (
          <p>
            Bu ilan {target.site} tesisine ait. İlanı incelemek için tesis
            kodunu düzelt.
          </p>
        ) : listing ? (
          <ShiftInfo d={listing} />
        ) : target ? (
          <div>
            <h1>Vardiya ilanı</h1>
            {listingState === "loading" && (
              <p role="status">İlan yükleniyor…</p>
            )}
            {listingState === "missing" && (
              <p role="status">İlan artık başvuruya açık değil.</p>
            )}
            {listingState === "error" && (
              <div role="alert">
                <p>İlan ayrıntıları yüklenemedi.</p>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => refreshListing((n) => n + 1)}
                >
                  Yeniden dene
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {privateConcorde ? (
              <>
                <h1>Concorde Luxury Resort</h1>
                <p>Bafra–İskele, Kuzey Kıbrıs · Özel test alanı</p>
              </>
            ) : (
              <>
                <h1>
                  Her vardiya
                  <br />
                  yerli yerinde.
                </h1>
                <p>Tesisteki ilk adımdan gün sonu onayına.</p>
              </>
            )}
            <Art />
          </>
        )}
        <small>
          liveDevelopment · {preview ? "Korumalı önizleme" : "Yerel pilot"}
        </small>
      </div>
      <form
        className="auth-form"
        aria-busy={busy}
        onSubmit={(e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          setError("");
          void submit(async () => {
            try {
              await api("login", { ...fields, slug, register });
              await onLogin();
            } catch (e: unknown) {
              setError(e instanceof Error ? e.message : "Giriş yapılamadı.");
            }
          });
        }}
      >
        <div className="auth-form-header">
          <small className="auth-kicker">
            {preview ? "Korumalı önizleme" : "Yerel sentetik pilot"}
          </small>
          <h2>{register ? "Çalışan hesabı oluştur" : "Oturum aç"}</h2>
          <p>
            {register
              ? "Sentetik bir çalışan hesabı açıp profilini tamamla."
              : "Tesis hesabını kullanarak kaldığın yerden devam et."}
          </p>
        </div>
        <fieldset disabled={busy} className="auth-fields">
          <label>
            Tesis kodu
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              readOnly={privateConcorde}
              required
            />
          </label>
          {register && <Field name="name" label="Görünen ad" maxLength={120} />}
          <Field
            label="Kullanıcı adı"
            name="login"
            autoComplete="username"
            placeholder={slug + (register || target ? ".worker" : ".hr")}
            pattern="[a-z0-9._\-]{3,48}"
            maxLength={48}
            autoCapitalize="none"
          />
          <Field
            label="Parola"
            name="password"
            autoComplete={register ? "new-password" : "current-password"}
            type="password"
            minLength={register ? 12 : undefined}
            maxLength={128}
          />
          {register && <small>En az 12 karakterli örnek parola kullan.</small>}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit">
            {busy ? "İşleniyor…" : register ? "Kaydol" : "Devam et"}
            {!busy && <ArrowRight />}
          </button>
          {!preview && !register && (
            <a href="/parola">Pilot kurtarma kodum var</a>
          )}
          {!preview && (
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setError("");
                setRegister(!register);
              }}
            >
              {register ? "Girişe dön" : "Çalışan olarak kayıt ol"}
              <ChevronRight />
            </button>
          )}
        </fieldset>
        {!privateConcorde && <ConcordeDemoLink />}
        <small className="auth-safety"><ShieldCheck aria-hidden="true" /> Test ortamı. Gerçek kişi veya banka bilgisi girmeyin.</small>
      </form>
    </section>
  );
}
export function Camera({ onRead }: { onRead: (v: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true,
      stream: MediaStream | undefined,
      timer: number;
    async function start() {
      if (!navigator.mediaDevices) throw Error();
      const { default: decode } = await import("jsqr");
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (!active) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const v = video.current!;
      v.srcObject = stream;
      await v.play();
      const c = document.createElement("canvas"),
        ctx = c.getContext("2d", { willReadFrequently: true })!;
      function read() {
        if (!active) return;
        c.width = 640;
        c.height = Math.floor((v.videoHeight * 640) / v.videoWidth) || 480;
        ctx.drawImage(v, 0, 0, c.width, c.height);
        const result = decode(
          ctx.getImageData(0, 0, c.width, c.height).data,
          c.width,
          c.height,
        );
        if (result) {
          onRead(result.data);
          stream?.getTracks().forEach((t) => t.stop());
          return;
        }
        timer = window.setTimeout(read, 180);
      }
      read();
    }
    start().catch(() =>
      setError(
        "Kamera açılmadı. İzin verin veya kapı görevlisinden istisna kaydı isteyin.",
      ),
    );
    return () => {
      active = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return error ? (
    <p>{error}</p>
  ) : (
    <video aria-label="QR kamerası" ref={video} playsInline muted />
  );
}

export function PreviewAccess({
  unlocked,
}: {
  unlocked: () => void | Promise<void>;
}) {
  const [error, setError] = useState("");
  const { busy, submit } = useSubmission();
  return (
    <section className="login">
      <div className="canvas">
        <Logo />
        <h1>
          Önizleme
          <br />
          alanı.
        </h1>
        <p>Otel vardiya pilotu</p>
        <Art />
        <small>liveDevelopment</small>
      </div>
      <form
        className="auth-form"
        aria-busy={busy}
        onSubmit={(e) => {
          e.preventDefault();
          const key = new FormData(e.currentTarget).get("key");
          setError("");
          void submit(async () => {
            try {
              await api("unlock", { key });
              await unlocked();
            } catch (x: unknown) {
              setError(x instanceof Error ? x.message : "Önizleme açılamadı.");
            }
          });
        }}
      >
        <ConcordeDemoLink />
        <div className="auth-form-header">
          <small className="auth-kicker"><ShieldCheck aria-hidden="true" /> Korumalı erişim</small>
          <h2>Önizlemeyi aç</h2>
          <p>Yalnızca test verisi kullanın. Kişisel bilgi girmeyin.</p>
        </div>
        <fieldset disabled={busy} className="auth-fields">
          <Field
            name="key"
            label="Önizleme anahtarı"
            type="password"
            autoComplete="off"
          />
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit">
            {busy ? "Kontrol ediliyor…" : "Devam et"}
            {!busy && <ArrowRight />}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
