import { useState } from "react";
import {
  api,
  at,
  Camera,
  Field,
  local,
  money,
  Sheet,
  ShiftInfo,
  dt,
  type Obj,
} from "./controls";
import { roles, labels } from "./tr";
const protectedActions = [
  "context",
  "privacy",
  "anonymize",
  "role",
  "join",
  "rule",
  "account",
  "member",
  "toggle",
  "openSite",
  "verifyBank",
  "period",
  "ledger",
  "confirmPeriod",
  "batch",
  "approveBatch",
  "send",
  "reconcile",
  "retry",
  "regroup",
  "closePeriod",
];
const reasons = [
  "approveSheet",
  "correct",
  "exception",
  "dispute",
  "resolveDispute",
  "absent",
  "cancel",
  "editShift",
  "cancelShift",
  "retry",
];
const number = (label: string, name: string, value = 0) => (
  <Field label={label} name={name} value={value} type="number" min={0} />
);
const date = (label: string, name: string, value: number) => (
  <Field label={label} name={name} value={local(value)} type="datetime-local" />
);
const identity = (label: string, name: string) => (
  <label className="check">
    <input type="checkbox" name={name} />
    {label}
  </label>
);
const AccountFields = () => (
  <>
    <Field label="Kullanıcı adı" name="login" />
    <Field
      label="İlk parola"
      name="newPassword"
      type="password"
      minLength={12}
    />
  </>
);
export async function download(type: string, id: string) {
  const r = await api("csv?type=" + type + "&id=" + id);
  const url = URL.createObjectURL(new Blob([r.csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "TEST-" + type + "-" + id.slice(0, 8) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function Actions({ modal: m, ctx: c, close, success, change }: any) {
  const { action: a, row: r = {}, title, extra = {} } = m,
    d = r.data ?? {},
    now = c.now;
  const [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [count, setCount] = useState(1),
    [code, setCode] = useState("");
  const role = c.user.role;
  const dept = (
    <Field
      name="dept"
      label="Departman"
      options={Object.fromEntries(c.depts.map((x: Obj) => [x.id, x.label]))}
    />
  );
  const confirm = protectedActions.includes(a);
  function fields() {
    switch (a) {
      case "detail":
        return (
          <>
            <ShiftInfo d={d} />
            {role === "worker" &&
              !c.rows.some(
                (x: Obj) => x.kind === "application" && x.parent === r.id,
              ) &&
              r.state === "published" && (
                <button
                  type="button"
                  onClick={() => change("apply", r, "Başvuruyu onayla")}
                >
                  Başvur
                </button>
              )}
            {role === "hr" && (
              <label>
                İlan bağlantısı
                <input
                  onFocus={(e) => e.target.select()}
                  readOnly
                  value={location.origin + "/ilan/" + c.site.slug + "/" + r.id}
                />
              </label>
            )}
          </>
        );
      case "respond":
        return (
          <>
            <ShiftInfo d={d.terms} />
            <p>
              Son teyit: {at(d.deadline)} · Kural v{d.rule.version}
            </p>
          </>
        );
      case "apply":
        return <ShiftInfo d={d} />;
      case "join":
        return (
          <>
            <Field label="Yeni tesis kodu" name="slug" />
            <Field label="Bu tesisteki görünen ad" name="name" />
            <p>
              Yeni tesiste boş profil açılır. Belgeler ve banka bilgileri
              kopyalanmaz.
            </p>
          </>
        );
      case "role":
        return (
          <>
            <Field
              name="role"
              label="Yeni rol"
              value={r.role}
              options={Object.fromEntries(
                Object.entries(roles).filter(
                  ([k]) => !["platform", "admin", "worker"].includes(k),
                ),
              )}
            />
            {dept}
          </>
        );
      case "privacy":
        return (
          <p>
            Bu tesisteki profil bilgileriniz için anonimleştirme talebi açılır.
            Operasyon ve finans kayıtları ayrıca incelenir.
          </p>
        );
      case "context":
        return (
          <p>
            {extra.slug} · {roles[extra.role]} bağlamına geçilecek.
          </p>
        );
      case "profile":
        return (
          <>
            {[
              ["İletişim", "contact"],
              ["Deneyim", "experience"],
              ["Yetkinlikler", "skills"],
              ["Uygun olduğum saatler", "availability"],
            ].map(([label, name]) => (
              <Field key={name} name={name} label={label} value={d[name]} />
            ))}
            <small>Değişiklik sonrası İK yeniden inceleyecek.</small>
          </>
        );
      case "review":
        return (
          <>
            <p>
              {d.name} · {d.experience}
              <br />
              {d.skills} · {d.contact} · {d.availability}
            </p>
            {extra.approve && (
              <>
                {identity("Sözleşme kontrol edildi", "contract")}
                {identity(
                  "Resmî işe giriş / çıkış bildirimi kontrol edildi",
                  "notice",
                )}
                {identity("Çalışma izni doğrulandı", "permit")}
                {identity("Belgeler kontrol edildi", "papers")}
              </>
            )}
          </>
        );
      case "document":
        return (
          <>
            <Field name="title" label="Belge türü" />
            <Field name="until" label="Geçerlilik sonu" type="date" />
            <Field
              name="file"
              label="Örnek görsel · JPG / PNG, en fazla 2 MB"
              type="file"
              accept="image/png,image/jpeg"
            />
          </>
        );
      case "request":
        return (
          <>
            {role === "hr" && dept}
            <Field name="venue" label="Etkinlik alanı" />
            {date("Son başvuru", "deadline", now + 30 * 60000)}
            {date("Başlangıç", "start", now + 60 * 60000)}
            {date("Bitiş", "end", now + 240 * 60000)}
            {number("Mola (dk)", "break", 15)}
            {number("Bütçe (kuruş)", "budget", 1000000)}
            {Array.from({ length: count }, (_, i) => (
              <fieldset key={i}>
                <legend>Görev {i + 1}</legend>
                <Field name={"title" + i} label="Pozisyon" />
                {number("Kontenjan", "capacity" + i, 3)}
                {number("Ücret (kuruş)", "rate" + i, 150000)}
                <Field
                  label="Hesaplama"
                  name={"mode" + i}
                  options={{ shift: "Vardiya başı", hour: "Saatlik" }}
                />
                <Field
                  name={"document" + i}
                  label="Zorunlu belge (isteğe bağlı)"
                  required={false}
                />
              </fieldset>
            ))}
            {count < 15 && (
              <button
                className="quiet"
                type="button"
                onClick={() => setCount(count + 1)}
              >
                + Pozisyon ekle
              </button>
            )}
            <Field name="meeting" label="Buluşma noktası" />
            <Field name="shuttle" label="Servis" />
            <Field name="dress" label="Kıyafet" />
            <Field name="terms" label="Koşullar ve iptal" type="textarea" />
          </>
        );
      case "editShift":
        return (
          <>
            {date("Başlangıç", "start", d.start)}
            {date("Bitiş", "end", d.end)}
            {number("Ücret (kuruş)", "rate", d.rate)}
            <p>
              Eski teyitler saklanır. Yeni koşullar yeniden onaya gönderilir.
            </p>
          </>
        );
      case "confirmPeriod":
      case "closePeriod":
      case "batch": {
        const rows = c.rows.filter(
          (x: Obj) => x.kind === "pay" && x.data.period === r.id,
        );
        return (
          <p>
            {c.site.name} · {d.label} · {rows.length} satır · Net{" "}
            {money(
              rows.reduce((n: number, p: Obj) => n + (p.data.net ?? 0), 0),
            )}
          </p>
        );
      }
      case "decide":
      case "bulk":
        return (
          <>
            <p>
              {extra.ids
                ? extra.ids.length + " aday seçildi."
                : c.members.find((x: Obj) => x.id === r.worker)?.name}
            </p>
            {extra.decision === "offer" &&
              date(
                "Son teyit",
                "deadline",
                Math.min(
                  now + 15 * 60000,
                  c.rows.find((x: Obj) => x.id === r.parent)?.data.end ??
                    Infinity,
                ),
              )}
            {extra.decision === "reserve" && number("Sıra önceliği", "rank", 1)}
          </>
        );
      case "scan":
        return (
          <>
            <p>
              {d.title} · {extra.dir === "in" ? "Giriş" : "Çıkış"} kaydedilecek.
            </p>
            {!code && <Camera onRead={setCode} />}
            <label>
              {code
                ? "Kod alındı, işlemi onaylayın."
                : "Alternatif: test kodunu yapıştırın"}
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                name="code"
                type="password"
                required
                autoComplete="off"
              />
            </label>
          </>
        );
      case "exception":
        return (
          <>
            <Field
              name="dir"
              label="İşlem"
              options={{ in: "Giriş", out: "Çıkış" }}
            />
            {date("Gerçekleşen saat", "at", now)}
          </>
        );
      case "correct":
        return (
          <>
            {date("Giriş", "start", d.start)}
            {date("Çıkış", "end", d.end)}
            {number("Mola (dk)", "pause", d.pause)}
          </>
        );
      case "account":
        return (
          <Field
            name="account"
            label="Test hesabı (TEST + en az 6 karakter)"
            pattern="TEST[A-Z0-9]{6,24}"
            placeholder="TEST123456"
          />
        );
      case "period":
        return (
          <>
            <Field
              label="Dönem adı"
              name="label"
              value={at(now, "LLLL yyyy")}
            />
            {date("Başlangıç", "start", dt(now).startOf("month").toMillis())}
            {date(
              "Bitiş (hariç)",
              "end",
              dt(now).startOf("month").plus({ months: 1 }).toMillis(),
            )}
          </>
        );
      case "ledger":
      case "reconcile":
        return (
          <>
            <p>
              {a === "ledger"
                ? "Muhasebe doğrulamasını kuruş olarak girin. Boş kesinti kabul edilmez."
                : "Bu işlem sadece test bankası sonuçlarını işler."}
            </p>
            <Field
              label="CSV dosyası"
              name="file"
              type="file"
              required={false}
              accept=".csv"
            />
            <Field
              label="veya CSV içeriği"
              name="csv"
              type="textarea"
              required={false}
            />
          </>
        );
      case "rule":
        return (
          <>
            {date("Yürürlük", "since", now)}
            {number("Fazla mesai (baz puan)", "overtime")}
            {number("Gece (baz puan)", "night")}
            {number("Tatil (baz puan)", "holiday")}
            {number("Ek ödeme (kuruş)", "addition")}
            <Field
              name="dates"
              label="Tatil günleri (YYYY-AA-GG, virgülle)"
              required={false}
            />
          </>
        );
      case "department":
        return <Field label="Departman adı" name="label" />;
      case "openSite":
        return (
          <>
            {role === "platform" && (
              <>
                <Field label="Şirket" name="company" />
                <Field
                  label="İlk yönetici parolası"
                  name="newPassword"
                  type="password"
                  minLength={12}
                />
              </>
            )}
            <Field label="Tesis adı" name="name" />
            <Field label="Tesis kodu" name="slug" />
          </>
        );
      case "member":
        return (
          <>
            <Field name="name" label="Görünen ad" />
            <AccountFields />
            <Field
              name="role"
              label="Rol"
              options={Object.fromEntries(
                Object.entries(roles).filter(([k]) => k !== "platform"),
              )}
            />
            {dept}
          </>
        );
      case "policy":
        return (
          <>
            <Field label="Marka" name="brand" value={c.site.policy.brand} />
            <Field
              name="color"
              label="Vurgu rengi"
              value={c.site.policy.color}
              options={{
                "#006960": "Petrol",
                "#24548d": "Mavi",
                "#703e68": "Mürdüm",
              }}
            />
            {Object.entries(labels).map(([k, v]) => (
              <label key={k} className="check">
                <input
                  type="checkbox"
                  name={k}
                  defaultChecked={c.site.policy[k]}
                />
                {v}
              </label>
            ))}
            {number(
              "Saklama hedefi (gün)",
              "retainDays",
              c.site.policy.retainDays,
            )}
          </>
        );
      default:
        return (
          <p>
            {d.label || d.title || r.name || d.masked || d.ref || c.site.name}
            {d.total != null
              ? " · " + money(d.total) + " · " + d.count + " kişi"
              : ""}
          </p>
        );
    }
  }
  async function submit(e: any) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const f = e.currentTarget,
        data: Obj = Object.fromEntries(new FormData(f));
      for (const el of f.querySelectorAll("input[type=checkbox]"))
        data[el.name] = el.checked;
      if (a === "request")
        data.positions = Array.from({ length: count }, (_, i) =>
          Object.fromEntries(
            ["title", "mode", "capacity", "rate", "document"].map((k) => [
              k,
              data[k + i],
            ]),
          ),
        );
      if (a === "rule")
        data.dates = data.dates
          .split(",")
          .map((x: string) => x.trim())
          .filter(Boolean);
      if (data.file?.size) {
        if (data.file.size > 2097152) throw Error("Dosya çok büyük.");
        if (a === "document")
          data.image = await new Promise<string>((resolve) => {
            const rd = new FileReader();
            rd.onload = () => resolve(String(rd.result).split(",")[1]);
            rd.readAsDataURL(data.file);
          });
        else data.csv = await data.file.text();
      }
      delete data.file;
      if (a === "context") {
        await api("context", { ...extra, ...data });
        location.href = "/";
        return;
      }
      const result = await api("act", {
        ...data,
        ...extra,
        id: r.id,
        action: a,
      });
      if (!result) throw Error("Yeniden oturum açın.");
      await success(result);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet title={title} close={close}>
      <form onSubmit={submit}>
        {fields()}
        {(reasons.includes(a) || extra.approve === false) && (
          <Field
            label="Gerekçe / açıklama"
            type="textarea"
            name="reason"
            minLength={4}
          />
        )}
        {confirm && (
          <>
            <small>
              {c.site.name} · Test ortamı, gerçek banka işlemi yapılmaz.
            </small>
            <Field
              label="Yeniden doğrulama parolası"
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </>
        )}
        {err && <p role="alert">{err}</p>}
        {a !== "detail" && (
          <button disabled={busy}>{busy ? "Kaydediliyor…" : "Onayla"}</button>
        )}
      </form>
    </Sheet>
  );
}
