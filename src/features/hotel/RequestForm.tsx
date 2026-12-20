import { useId, useState } from "react";
import {
  CalendarDays,
  ClipboardList,
  Plus,
  Trash2,
  UsersRound,
} from "lucide-react";
import { DateTime } from "luxon";
import { at, Field, local, money, type Obj } from "../../controls";

export function requestAmounts(data: Obj, zone: string, now: number) {
  function currency(value: string) {
    const source = String(value ?? "")
      .trim()
      .replace(",", ".");
    if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(source))
      throw Error("Tutarı TL olarak, en fazla iki ondalık basamakla girin.");
    const amount = Math.round(Number(source) * 100);
    if (amount < 1 || amount > 100_000_000)
      throw Error("Ücret ve bütçe 0,01 TL ile 1.000.000 TL arasında olmalı.");
    return amount;
  }
  const time = (value: string) => DateTime.fromISO(value, { zone }).toMillis();
  const start = time(data.start),
    end = time(data.end),
    deadline = time(data.deadline);
  const worked = (end - start) / 60_000 - Number(data.break);
  if (!(
    deadline > now &&
    deadline <= start &&
    worked > 0 &&
    end - start <= 86_400_000
  ))
    throw Error(
      "Son başvuru gelecekte ve başlangıçtan geç olmaymalı. Vardiya 24 saati aşmamalı ve mola süresinden uzun olmalı.",
    );
  const last = DateTime.fromMillis(end, { zone }).plus({
    days: (Number(data.repeat) - 1) * Number(data.interval),
  });
  if (last > DateTime.fromMillis(now, { zone }).plus({ months: 12 }))
    throw Error("Bir yıldan ileriye plan yapılamaz.");
  const budget = currency(data.budget);
  if (
    !data.positions.every((p: Obj) => String(p.title ?? "").trim()) ||
    ![data.venue, data.meeting, data.terms].every((v) => String(v ?? "").trim())
  )
    throw Error("Alan, pozisyon, buluşma noktası ve koşullar boş bırakılamaz.");
  const positions = data.positions.map((p: Obj) => ({
    ...p,
    rate: currency(p.rate),
  }));
  const forecast = positions.reduce(
    (sum: number, p: Obj) =>
      sum + Number(p.capacity) * p.rate * (p.mode === "hour" ? worked / 60 : 1),
    0,
  );
  return {
    payload: {
      ...data,
      positions,
      budget,
      shuttle: String(data.shuttle ?? "").trim() || "Belirtilmedi",
      dress: String(data.dress ?? "").trim() || "Belirtilmedi",
    },
    forecast,
  };
}

function Group({
  n,
  title,
  icon: Icon,
  children,
}: {
  n: number;
  title: string;
  icon: typeof CalendarDays;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="recruit-form-group">
      <legend>
        <span>{String(n).padStart(2, "0")}</span>
        <Icon aria-hidden="true" /> {title}
      </legend>
      {children}
    </fieldset>
  );
}

export function RequestFields({
  c,
  ids,
  add,
  remove,
}: {
  c: Obj;
  ids: number[];
  add: () => void;
  remove: (id: number) => void;
}) {
  const [recurrence, setRecurrence] = useState(false);
  const [offline, setOffline] = useState(false);
  const checkbox = useId();
  return (
    <div className="recruit-form-fields">
      <p className="recruit-form-prose">
        İlan önce taslak olarak kaydedilir. Adaylara açılmadan önce ayrı bir
        yayın kontrolü yapılır.
      </p>
      <Group n={1} title="Vardiya planı" icon={CalendarDays}>
        <div className="recruit-form-grid">
          {c.user.role === "hr" && (
            <label>
              Departman
              <select name="dept" defaultValue="" required>
                <option value="" disabled>
                  Departman seçin
                </option>
                {c.depts.map((d: Obj) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Field
            name="venue"
            label="Çalışma alanı"
            placeholder="Örn. Ana restoran"
            maxLength={400}
          />
          <Field
            label="Başlangıç"
            name="start"
            type="datetime-local"
            value={local(c.now + 3_600_000)}
          />
          <Field
            label="Bitiş"
            name="end"
            type="datetime-local"
            value={local(c.now + 14_400_000)}
          />
          <Field
            label="Son başvuru"
            name="deadline"
            type="datetime-local"
            value={local(c.now + 1_800_000)}
          />
          <Field
            label="Mola (dk)"
            name="break"
            value={15}
            type="number"
            min={0}
            max={240}
          />
        </div>
        <label className="check" htmlFor={checkbox}>
          <input
            id={checkbox}
            type="checkbox"
            checked={recurrence}
            onChange={(e) => setRecurrence(e.target.checked)}
          />
          Bu vardiyayı tekrarla
        </label>
        {recurrence ? (
          <div className="recruit-form-grid">
            <Field
              label="Toplam tekrar"
              name="repeat"
              value={2}
              type="number"
              min={2}
              max={12}
            />
            <Field
              label="Tekrar sıklığı"
              name="interval"
              options={{ "7": "Haftalık", "1": "Günlük" }}
              value="7"
            />
          </div>
        ) : (
          <>
            <input type="hidden" name="repeat" value="1" />
            <input type="hidden" name="interval" value="7" />
          </>
        )}
      </Group>
      <Group n={2} title="Pozisyon ve ücret" icon={UsersRound}>
        {ids.map((id, i) => (
          <div className="recruit-position" key={id}>
            <div className="recruit-position-head">
              <strong>Pozisyon {i + 1}</strong>
              {ids.length > 1 && (
                <button
                  className="quiet"
                  type="button"
                  onClick={() => remove(id)}
                  aria-label={`Pozisyon ${i + 1} kaldır`}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="recruit-form-grid">
              <Field
                name={"title" + id}
                label="Pozisyon adı"
                placeholder="Örn. Banket servis personeli"
                maxLength={400}
              />
              <Field
                label="Kontenjan"
                name={"capacity" + id}
                value={1}
                type="number"
                min={1}
                max={500}
              />
              <Field
                label="Ücret (TL)"
                name={"rate" + id}
                inputMode="decimal"
                placeholder="Örn. 1500"
                maxLength={10}
              />
              <Field
                label="Hesaplama"
                name={"mode" + id}
                options={{ shift: "Vardiya başı", hour: "Saatlik" }}
              />
              <Field
                name={"experience" + id}
                label="Deneyim"
                options={{
                  unset: "Belirtilmedi",
                  entry: "İlk vardiyaya açık",
                  experienced: "Deneyim isteniyor",
                }}
              />
              <Field
                name={"document" + id}
                label="Zorunlu belge (isteğe bağlı)"
                required={false}
                maxLength={80}
              />
            </div>
          </div>
        ))}
        <div className="recruit-form-grid">
          <Field
            label="Vardiya bütçesi (TL)"
            name="budget"
            inputMode="decimal"
            placeholder="Örn. 3000"
            maxLength={10}
          />
          {ids.length < 15 && (
            <button className="quiet" type="button" onClick={add}>
              <Plus aria-hidden="true" /> Pozisyon ekle
            </button>
          )}
        </div>
      </Group>
      <Group n={3} title="Adayın göreceği bilgiler" icon={ClipboardList}>
        <Field
          name="meeting"
          label="Buluşma noktası"
          maxLength={400}
          placeholder="Örn. Personel giriş kapısı"
        />
        <Field
          name="terms"
          label="Koşullar ve iptal"
          type="textarea"
          maxLength={400}
        />
        <label className="check">
          <input type="checkbox" name="meal" /> Yemek sağlanır
        </label>
        <button
          className="quiet"
          type="button"
          aria-expanded={offline}
          onClick={() => setOffline(!offline)}
        >
          {offline ? "Ek bilgileri gizle" : "Servis ve kıyafet bilgisi ekle"}
        </button>
        <div className="recruit-form-grid" hidden={!offline}>
          <Field
            name="shuttle"
            label="Servis"
            required={false}
            maxLength={400}
          />
          <Field
            name="dress"
            label="Kıyafet"
            required={false}
            maxLength={400}
          />
        </div>
      </Group>
    </div>
  );
}

export function DraftSummary({
  draft,
  forecast,
}: {
  draft: Obj;
  forecast: number;
}) {
  const date = (value: string) =>
    at(DateTime.fromISO(value, { zone: draft.zone }).toMillis());
  return (
    <section className="recruit-review">
      <p className="recruit-kicker">
        <span /> Taslak önizlemesi
      </p>
      <h3>{draft.venue}</h3>
      <p>
        {date(draft.start)} — {date(draft.end)} · {Number(draft.repeat)} vardiya
      </p>
      <p>
        Son başvuru: {date(draft.deadline)} · Buluşma: {draft.meeting}
      </p>
      <dl className="recruit-review-totals">
        <div>
          <dt>Vardiya başı ücret tahmini</dt>
          <dd>{money(Math.round(forecast))}</dd>
        </div>
        <div>
          <dt>Vardiya başı bütçe</dt>
          <dd>{money(draft.budget)}</dd>
        </div>
      </dl>
      <ul className="recruit-review-positions">
        {draft.positions.map((p: Obj, i: number) => (
          <li key={i}>
            <strong>
              {p.title} · {p.capacity} yer
            </strong>
            <small>
              {money(p.rate)} / {p.mode === "hour" ? "saat" : "vardiya"}
            </small>
          </li>
        ))}
      </ul>
      <p>{draft.terms}</p>
      {forecast > draft.budget && (
        <p className="recruit-blocked">
          Bu bütçe ilanı yayınlamak için yetersiz. Kaydetmeden önce bütçeyi veya
          pozisyonları düzenleyin.
        </p>
      )}
    </section>
  );
}
