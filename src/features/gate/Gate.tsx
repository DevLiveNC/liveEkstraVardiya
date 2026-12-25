import { useEffect, useState } from "react";
import { Building2, Clock3, ShieldCheck, RefreshCw, LogOut } from "lucide-react";
import { api, Logo, type Obj } from "../../controls";
import { Line } from "../../ui/Panel";

export function Gate({
  c,
  act,
  logout,
}: {
  c: Obj;
  act: (action: string, row: Obj, title: string) => void;
  logout: () => void;
}) {
  const [qr, setQR] = useState<Obj>(),
    [error, setError] = useState(""),
    [tick, setTick] = useState(Date.now()),
    [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true,
      requested = 0;
    async function fetchQR() {
      const current = ++requested;
      const started = Date.now();
      try {
        const q = await api("kiosk");
        if (!active || current !== requested || !navigator.onLine) return;
        setQR(
          q
            ? {
                ...q,
                localExpires: started + Math.max(0, q.expires - q.issued),
              }
            : undefined,
        );
        setError(q ? "" : "Oturum kapatıldı.");
      } catch {
        if (!active || current !== requested) return;
        setQR(undefined);
        setError("Bağlantı kesildi.");
      }
    }
    const offline = () => {
      requested++;
      setQR(undefined);
      setError("Bağlantı kesildi. Eski QR okutulamaz.");
    };
    if (navigator.onLine) void fetchQR();
    else offline();
    const refresh = window.setInterval(() => {
      if (navigator.onLine) void fetchQR();
    }, 20000);
    const clock = window.setInterval(() => setTick(Date.now()), 250);
    window.addEventListener("offline", offline);
    window.addEventListener("online", fetchQR);
    return () => {
      active = false;
      clearInterval(refresh);
      clearInterval(clock);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", fetchQR);
    };
  }, [reload]);
  const remaining = qr
    ? Math.max(0, Math.ceil((qr.localExpires - tick) / 1000))
    : 0;
  return (
    <main className="gate">
      <header className="gate-top">
        <Logo />
        <span className="gate-mode"><ShieldCheck aria-hidden="true" /> Korumalı pilot</span>
        <button className="quiet" onClick={logout}>
          <LogOut aria-hidden="true" /> Oturumu kapat
        </button>
      </header>
      <section className="gate-identity">
        <p className="gate-kicker"><Building2 aria-hidden="true" /> Kapı çalışma alanı</p>
        <h1>{c.site.name}</h1>
        <p className="gate-location">{c.site.gate}</p>
        <p className={"gate-connection " + (error ? "offline" : "")}><span aria-hidden="true" />
          {error ? "Çevrimdışı" : remaining ? "Bağlı" : "Kod bekleniyor"}
        </p>
      </section>
      {error && <p role="alert">{error}</p>}
      {qr && remaining > 0 ? (
        <>
          <img alt="Giriş ve çıkış QR kodu" src={qr.image} />
          <p className="gate-instruction">Telefonunuzdan QR okut’u açın.</p>
          <small className="gate-timer" aria-label="QR kalan süre"><Clock3 aria-hidden="true" />
            Bu kod {remaining} sn geçerli.
          </small>
          <progress
            aria-label="QR geçerlilik süresi"
            max={30}
            value={Math.min(30, remaining)}
          />
        </>
      ) : !error ? (
        <p role="status">Yeni QR kodu bekleniyor…</p>
      ) : null}
      <button className="quiet gate-reload" onClick={() => setReload((n) => n + 1)}>
        <RefreshCw aria-hidden="true" /> QR kodunu yenile
      </button>
      <details>
        <summary>Test kodu / istisna</summary>
        {qr && remaining > 0 && (
          <input
            aria-label="Test kodu"
            readOnly
            value={qr.code}
            onFocus={(e) => e.target.select()}
          />
        )}
        {c.rows.map((r: Obj) => (
          <Line
            key={r.id}
            name={c.members.find((m: Obj) => m.id === r.worker)?.name}
            info={r.data.title}
          >
            <button
              disabled={Boolean(error)}
              onClick={() => act("exception", r, "İstisna aç")}
            >
              İstisna aç
            </button>
          </Line>
        ))}
      </details>
    </main>
  );
}
