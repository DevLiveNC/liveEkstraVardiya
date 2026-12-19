import { useState, type FormEvent } from "react";
import { api, Logo } from "../../controls";

export function RecoveryCode() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const element = e.currentTarget,
      values = new FormData(element);
    setBusy(true);
    setError("");
    setCode("");
    try {
      const result = await api("act", {
        action: "makeRecovery",
        password: values.get("password"),
      });
      if (!result?.code) throw Error("Kod oluşturulamadı.");
      setCode(result.code);
      element.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kod oluşturulamadı.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel onboarding-panel">
      <header>
        <h2>Yerel hesap kurtarma</h2>
      </header>
      <details>
        <summary>Tek kullanımlık kod oluştur</summary>
        <p>
          Kod 24 saat geçerlidir; yeni kod eskisini iptal eder. Kod e-postayla
          gönderilmez.
        </p>
        <form onSubmit={submit}>
          <label>
            Geçerli parola
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>
            {busy ? "Oluşturuluyor…" : "Kurtarma kodu oluştur"}
          </button>
          {code && (
            <label>
              Kodu güvenli bir yerde saklayın
              <input
                value={code}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
          )}
        </form>
      </details>
    </section>
  );
}

export function ResetPassword() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ error: boolean; text: string }>();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    setBusy(true);
    setResult(undefined);
    try {
      const r = await api("recovery", Object.fromEntries(new FormData(form)));
      if (!r?.ok) throw Error("Parola güncellenemedi.");
      form.reset();
      setResult({
        error: false,
        text: "Pilot parolanız değişti. Önceki oturumlar kapatıldı.",
      });
    } catch (e) {
      setResult({
        error: true,
        text: e instanceof Error ? e.message : "Parola güncellenemedi.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="public-pilot">
      <header className="public-top">
        <Logo />
        <a href="/giris">Oturum aç</a>
      </header>
      <section className="public-section">
        <h1>Pilot parolasını yenile</h1>
        <p>
          Daha önce hesabınızda oluşturduğunuz kodu kullanın. Kodunuz yoksa bu
          ekrandan yeni kod verilemez.
        </p>
        <form className="demo-form" onSubmit={submit}>
          <label>
            Kullanıcı adı
            <input name="login" autoComplete="username" required />
          </label>
          <label>
            Kurtarma kodu
            <input
              name="code"
              autoComplete="off"
              type="password"
              minLength={64}
              maxLength={64}
              required
            />
          </label>
          <label>
            Yeni parola
            <input
              name="password"
              minLength={12}
              maxLength={128}
              type="password"
              autoComplete="new-password"
              required
            />
          </label>
          {result && (
            <p role={result.error ? "alert" : "status"}>{result.text}</p>
          )}
          <button disabled={busy || result?.error === false}>
            {busy ? "Kaydediliyor…" : "Parolayı değiştir"}
          </button>
        </form>
      </section>
    </main>
  );
}
