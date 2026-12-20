import { useEffect, useRef, useState, type FormEvent } from "react";
import { PublicationSummary } from "./features/hotel/Recruitment";
import {
  DraftSummary,
  RequestFields,
  requestAmounts,
} from "./features/hotel/RequestForm";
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
  "platformTier",
  "platformReview",
  "platformBulletin",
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
  "evaluateWorker",
  "appealEvaluation",
  "resolveEvaluation",
  "withdrawApplication",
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
  if (!r?.csv) throw Error("Dosya alınamadı. Oturumunuzu kontrol edin.");
  const url = URL.createObjectURL(new Blob([r.csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "TEST-" + type + "-" + id.slice(0, 8) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function Actions({ modal: m, ctx: c, close, success, change, privateConcorde = false }: any) {
  const { action: a, row: r = {}, title, extra = {} } = m,
    d = r.data ?? {},
    now = c.now;
  const [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [positionIds, setPositionIds] = useState([0]),
    [code, setCode] = useState("");
  const nextPosition = useRef(1);
  const [draft, setDraft] = useState<Obj>();
  const [forecast, setForecast] = useState(0);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const previewFocus = useRef<HTMLElement>(null);
  const [preview, setPreview] = useState<Obj>();
  const publication = a === "publish" || a === "submit";
  useEffect(() => {
    if (!publication) return;
    let active = true;
    setErr("");
    setPreview(undefined);
    void api("publication-preview/" + r.id)
      .then((value) => {
        if (!value) throw Error("Oturumunuzu tekrar açın.");
        if (active) setPreview(value);
      })
      .catch((e: Error) => {
        if (active) setErr(e.message);
      });
    return () => {
      active = false;
    };
  }, [publication, previewAttempt, r.id]);
  useEffect(() => {
    if (draft) previewFocus.current?.focus();
  }, [draft]);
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
      case "talentEdit":
        return (
          <>
            <p>Bu not sadece bu tesisin İK ekibine görünür.</p>
            <label className="check">
              <input
                type="checkbox"
                name="favorite"
                defaultChecked={d.favorite}
              />
              Favori adaya ekle
            </label>
            <label>
              Ekip grubu
              <input name="group" maxLength={60} defaultValue={d.group} />
            </label>
            <label>
              İK notu
              <textarea name="note" maxLength={400} defaultValue={d.note} />
            </label>
          </>
        );
      case "inviteWorker":
        return (
          <>
            <p>
              Adaya yalnız uygulama içi davet gider; kabul, başvuru oluşturur ve
              rezervasyon yapmaz.
            </p>
            <Field label="Vardiya" name="shift" options={d.choices} />
          </>
        );
      case "respondInvite":
        return (
          <p>
            {extra.accept
              ? "Daveti kabul etmek başvuru oluşturur. Vardiya, İK teklifi ve teyit tamamlandığında kesinleşir."
              : "Bu vardiya davetini reddedeceksiniz."}
          </p>
        );
      case "evaluateWorker":
        return (
          <Field
            label="Puan"
            name="score"
            options={{
              "1": "1 / 5",
              "2": "2 / 5",
              "3": "3 / 5",
              "4": "4 / 5",
              "5": "5 / 5",
            }}
          />
        );
      case "withdrawApplication":
        return <p>Bu başvuruyu ve varsa açık teklifi geri çekeceksiniz.</p>;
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
      case "publish":
      case "submit":
        return preview ? (
          <PublicationSummary
            preview={preview}
            title={d.venue ?? "Vardiya talebi"}
            approval={a === "submit" && preview.approvalRequired}
          />
        ) : err ? (
          <button
            type="button"
            className="quiet"
            onClick={() => setPreviewAttempt((n) => n + 1)}
          >
            Önizlemeyi yeniden yükle
          </button>
        ) : (
          <p role="status">Yayın önizlemesi hazırlanıyor…</p>
        );
      case "repeatRequest":
        return (
          <>
            <p>
              Bu talebin pozisyonları, kontenjanı ve bütçesi şablon olarak
              kullanılır. Yeni kayıtlar taslak kalır.
            </p>
            {date("Son başvuru", "deadline", now + 30 * 60000)}
            {date("İlk başlangıç", "start", now + 60 * 60000)}
            {date("İlk bitiş", "end", now + 240 * 60000)}
            <Field
              label="Toplam tekrar"
              name="repeat"
              value={2}
              type="number"
              min={1}
              max={12}
            />
            <Field
              label="Tekrar sıklığı"
              name="interval"
              options={{ "7": "Haftalık", "1": "Günlük" }}
              value="7"
            />
          </>
        );
      case "request":
        return (
          <RequestFields
            c={c}
            ids={positionIds}
            add={() => {
              const id = nextPosition.current++;
              setPositionIds((ids) => (ids.length >= 15 ? ids : [...ids, id]));
            }}
            remove={(id) =>
              setPositionIds((ids) =>
                ids.length === 1 ? ids : ids.filter((x) => x !== id),
              )
            }
          />
        );
      case "editShift":
        return (
          <>
            {date("Başlangıç", "start", extra.proposedStart ?? d.start)}
            {date("Bitiş", "end", extra.proposedEnd ?? d.end)}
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
              {d.title} ·{" "}
              {
                (
                  {
                    in: "Giriş",
                    out: "Çıkış",
                    breakStart: "Mola başlangıcı",
                    breakEnd: "Mola bitişi",
                  } as Record<string, string>
                )[extra.dir]
              }{" "}
              kaydedilecek.
            </p>
            <p className="muted">
              Sunucu onayı görünmeden kapı işlemi tamamlanmış sayılmaz.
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
      case "platformTier":
        return (
          <Field
            label="Pilot paketi"
            name="tier"
            options={{ starter: "Başlangıç", pilot: "Pilot" }}
            value={d.tier}
          />
        );
      case "platformReview":
        return (
          <p>
            {d.sample_name} · {d.facility_count} tesis. İncelendi olarak
            işaretlemek üyelik veya harici iletişim başlatmaz.
          </p>
        );
      case "platformBulletin":
        return (
          <>
            <Field
              label="Hedef tesis"
              name="site"
              required={false}
              options={{
                "": "Tüm pilot tesisler",
                ...Object.fromEntries(
                  (d.sites ?? []).map((s: Obj) => [s.id, s.name]),
                ),
              }}
            />
            <Field
              label="Duyuru"
              name="body"
              type="textarea"
              maxLength={320}
              minLength={8}
            />
            <Field
              label="Gösterim süresi (gün)"
              name="days"
              type="number"
              min={1}
              max={7}
              value={1}
            />
          </>
        );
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
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (publication && !preview?.ready)) return;
    if (a === "request" && draft && forecast > draft.budget) return;
    if (
      (publication || a === "request" || a === "repeatRequest") &&
      !navigator.onLine
    ) {
      setErr(
        "Bağlantı yok; ilan işlemi kaydedilmedi. Bağlantı geldiğinde tekrar deneyin.",
      );
      return;
    }
    if (a === "scan" && !navigator.onLine) {
      setErr(
        "Bağlantı yok; işlem kaydedilmedi. Bağlanınca güncel QR kodunu okutun.",
      );
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const continueToReview =
        (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
          "data-continue",
        ) === "review";
      const f = e.currentTarget,
        data: Obj = Object.fromEntries(new FormData(f));
      for (const el of f.querySelectorAll<HTMLInputElement>(
        "input[type=checkbox][name]",
      ))
        data[el.name] = el.checked;
      if (a === "evaluateWorker") data.score = Number(data.score);
      if (a === "request")
        data.positions = positionIds.map((i) =>
          Object.fromEntries(
            ["title", "mode", "capacity", "rate", "document", "experience"].map(
              (k) => [k, data[k + i]],
            ),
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
        location.href = "/pilot";
        return;
      }
      if (["request", "repeatRequest"].includes(a) && !draft) {
        if (a === "request") {
          const prepared = requestAmounts(data, c.site.zone, now);
          setForecast(prepared.forecast);
          setDraft(prepared.payload);
        } else setDraft(data);
        return;
      }
      const result = await api(privateConcorde && a === "scan" ? "qr" : "act", {
        ...(draft ?? data),
        ...extra,
        ...(a === "editShift" ? { expectedRevision: d.revision ?? 0 } : {}),
        ...(a === "repeatRequest" ? { template: r.id } : {}),
        id: r.id,
        action: ["request", "repeatRequest"].includes(a) ? "planRequest" : a,
      });
      if (!result) throw Error("Yeniden oturum açın.");
      await success(result, continueToReview && result.requests?.length === 1);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet title={title} close={close}>
      <form
        onSubmit={submit}
        className={
          a === "request" || publication ? "recruit-action-form" : undefined
        }
      >
        <div className="action-fields" hidden={Boolean(draft)}>
          {fields()}
        </div>
        {draft && a === "request" && (
          <div
            className="recruit-draft"
            ref={(el) => {
              previewFocus.current = el;
            }}
            tabIndex={-1}
            aria-label="Taslak önizlemesi"
          >
            <DraftSummary
              draft={{ ...draft, zone: c.site.zone }}
              forecast={forecast}
            />
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setErr("");
                setDraft(undefined);
              }}
            >
              Bilgileri düzenle
            </button>
          </div>
        )}
        {draft && a !== "request" && (
          <section
            className="planning-preview"
            ref={(el) => {
              previewFocus.current = el;
            }}
            tabIndex={-1}
          >
            <h3>Taslak önizlemesi</h3>
            <p>
              {draft.venue ?? d.venue} · {draft.repeat}{" "}
              {draft.interval === "1" ? "günlük" : "haftalık"} kayıt
            </p>
            <p>
              {draft.start?.replace("T", " ")} — {draft.end?.replace("T", " ")}
            </p>
            {draft.positions?.map((row: Obj, i: number) => (
              <p key={i}>
                {row.title} · {row.capacity} kişilik kontenjan
              </p>
            ))}
            <button
              type="button"
              className="quiet"
              onClick={() => setDraft(undefined)}
            >
              Bilgileri düzenle
            </button>
          </section>
        )}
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
          <button
            disabled={
              busy ||
              (publication && !preview?.ready) ||
              (a === "request" && Boolean(draft) && forecast > draft?.budget)
            }
          >
            {busy
              ? "Kaydediliyor…"
              : a === "request"
                ? draft
                  ? "Taslağı kaydet"
                  : "İlan önizlemesine geç"
                : a === "repeatRequest"
                  ? draft
                    ? "Taslakları oluştur"
                    : "Önizle"
                  : publication
                    ? a === "submit" && preview?.approvalRequired
                      ? "Onay için gönder"
                      : "İlanı yayınla"
                    : "Onayla"}
          </button>
        )}
        {a === "request" &&
          Number(draft?.repeat) === 1 &&
          forecast <= draft?.budget && (
            <button
              type="submit"
              className="quiet"
              data-continue="review"
              disabled={busy}
            >
              Kaydet ve {role === "hr" ? "yayın kontrolüne" : "onay kontrolüne"}{" "}
              geç
            </button>
          )}
      </form>
    </Sheet>
  );
}
