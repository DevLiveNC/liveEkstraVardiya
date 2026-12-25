import {
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type FormEvent,
} from "react";
import { api, at, Empty, type Obj } from "../../controls";
import { Line, Panel } from "../../ui/Panel";

export function TalentPool({
  edit,
  invite,
  review,
  revision,
  offline,
}: {
  edit: (r: Obj) => void;
  invite: (r: Obj, choices: Record<string, string>) => void;
  review: (r: Obj) => ReactNode;
  revision: number;
  offline: boolean;
}) {
  const [values, setValues] = useState({
      q: "",
      status: "",
      view: "all",
      group: "",
    }),
    [filter, setFilter] = useState(values),
    [page, setPage] = useState(0),
    [data, setData] = useState<Obj>(),
    [error, setError] = useState(""),
    [tryAgain, setTryAgain] = useState(0);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [inviteShift, setInviteShift] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [inviteResults, setInviteResults] = useState<Obj[]>([]);
  const inviteLock = useRef(false);
  const names = Object.values(picked);
  async function sendInvites(e: FormEvent) {
    e.preventDefault();
    if (
      offline ||
      inviteLock.current ||
      !inviteShift ||
      !names.length ||
      !data?.shifts.some((s: Obj) => s.id === inviteShift)
    )
      return;
    inviteLock.current = true;
    setInviteBusy(true);
    setInviteError("");
    setInviteResults([]);
    const ids = Object.keys(picked);
    try {
      const result = await api("act", {
        action: "bulkInvite",
        ids,
        shift: inviteShift,
      });
      if (!result) throw Error("Oturumunuzu tekrar açın.");
      setInviteResults(
        result.results.map((r: Obj) => ({
          ...r,
          name: picked[r.id] ?? "Aday",
        })),
      );
      setPicked({});
      setInviteShift("");
      setTryAgain((n) => n + 1);
    } catch (e) {
      setInviteError(
        e instanceof Error ? e.message : "Davet sonucu alınamadı.",
      );
    } finally {
      inviteLock.current = false;
      setInviteBusy(false);
    }
  }
  useEffect(() => {
    let mounted = true;
    setError("");
    setData(undefined);
    const qs = new URLSearchParams(
      Object.entries({ ...filter, page: String(page) }).filter(([, v]) =>
        Boolean(v),
      ),
    );
    void api("hr-pool?" + qs)
      .then((r) => {
        if (!r) throw Error("Oturumunuzu tekrar açın.");
        if (mounted) setData(r);
      })
      .catch((e: Error) => {
        if (mounted) setError(e.message);
      });
    return () => {
      mounted = false;
    };
  }, [filter, page, revision, tryAgain]);
  return (
    <Panel title="Aday havuzu">
      <form
        className="hotel-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(0);
          setPicked({});
          setInviteShift("");
          setFilter({ ...values });
        }}
      >
        <label>
          Aday ara
          <input
            value={values.q}
            maxLength={80}
            onChange={(e) => setValues({ ...values, q: e.target.value })}
          />
        </label>
        <label>
          Profil durumu
          <select
            value={values.status}
            onChange={(e) => setValues({ ...values, status: e.target.value })}
          >
            <option value="">Tümü</option>
            <option value="approved">Onaylı</option>
            <option value="pending">Bekliyor</option>
            <option value="returned">İade edildi</option>
          </select>
        </label>
        <label>
          Aday listesi
          <select
            value={values.view}
            onChange={(e) => setValues({ ...values, view: e.target.value })}
          >
            <option value="all">Tümü</option>
            <option value="favorite">Favoriler</option>
            <option value="previous">Daha önce çalışanlar</option>
            <option value="reserve">Yedekler</option>
            <option value="invite">Davete izin verenler</option>
          </select>
        </label>
        <label>
          Ekip grubu
          <select
            value={values.group}
            onChange={(e) => setValues({ ...values, group: e.target.value })}
          >
            <option value="">Tümü</option>
            {data?.groups.map((name: string) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <button disabled={inviteBusy}>Filtrele</button>
      </form>
      {error && (
        <p role="alert">
          {error}{" "}
          <button className="quiet" onClick={() => setTryAgain((n) => n + 1)}>
            Yeniden dene
          </button>
        </p>
      )}
      {!data && !error && <p role="status">Adaylar yükleniyor…</p>}
      {data && (
        <>
          <section
            className="hotel-bulk-invite"
            aria-labelledby="hotel-bulk-invite-title"
          >
            <div>
              <h3 id="hotel-bulk-invite-title">Acil personel çağrısı</h3>
              <p>
                İletişim izni veren ve profili onaylı adayları seçin. En fazla
                20 adaya uygulama içi örnek vardiya daveti gönderilir; otomatik
                teklif veya atama yapılmaz.
              </p>
            </div>
            <form onSubmit={sendInvites}>
              <label>
                Vardiya seçin
                <select
                  required
                  value={inviteShift}
                  disabled={inviteBusy || offline}
                  onChange={(e) => setInviteShift(e.target.value)}
                >
                  <option value="">Açık vardiya seçin</option>
                  {data.shifts.map((s: Obj) => (
                    <option key={s.id} value={s.id}>
                      {s.title} · {at(s.start)}
                    </option>
                  ))}
                </select>
              </label>
              <p>{names.length} / 20 aday seçildi</p>
              <button
                type="submit"
                disabled={
                  !names.length || !inviteShift || inviteBusy || offline
                }
              >
                {inviteBusy
                  ? "Davetler kaydediliyor…"
                  : "Örnek davetleri gönder"}
              </button>
              <button
                type="button"
                className="quiet"
                disabled={!names.length || inviteBusy}
                onClick={() => setPicked({})}
              >
                Seçimi temizle
              </button>
            </form>
            {inviteError && <p role="alert">{inviteError}</p>}
            {inviteResults.length > 0 && (
              <ul aria-label="Toplu davet sonuçları" role="status">
                {inviteResults.map((r: Obj) => (
                  <li key={r.id}>
                    <strong>{r.name}</strong> ·{" "}
                    {r.ok ? "Örnek davet gönderildi" : r.error}
                  </li>
                ))}
              </ul>
            )}
          </section>
          {!data.rows.length && <Empty />}
          {data.rows.map((r: Obj) => (
            <Line
              key={r.id}
              tag={
                r.invites && r.state === "approved" ? (
                  <input
                    type="checkbox"
                    aria-label={r.name + " çağrı için seç"}
                    checked={Object.hasOwn(picked, r.id)}
                    disabled={
                      offline ||
                      inviteBusy ||
                      (!Object.hasOwn(picked, r.id) && names.length >= 20)
                    }
                    onChange={(e) =>
                      setPicked((before) => {
                        const next = { ...before };
                        if (e.target.checked) next[r.id] = r.name;
                        else delete next[r.id];
                        return next;
                      })
                    }
                  />
                ) : undefined
              }
              name={r.name}
              state={r.state}
              info={[
                r.experience,
                r.skills,
                r.group,
                r.favorite ? "Favori" : null,
                r.reserve ? "Yedek" : null,
                r.previous ? "Önceki çalışan" : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            >
              {review(r)}
              <button className="quiet" onClick={() => edit(r)}>
                {r.note ? "İK notunu aç" : "İK notu ve grup"}
              </button>
              {r.invites &&
                r.state === "approved" &&
                data.shifts.length > 0 && (
                  <button
                    onClick={() =>
                      invite(
                        r,
                        Object.fromEntries(
                          data.shifts.map((s: Obj) => [
                            s.id,
                            s.title + " · " + at(s.start),
                          ]),
                        ),
                      )
                    }
                  >
                    Vardiyaya davet et
                  </button>
                )}
            </Line>
          ))}
          {data.total > 20 && (
            <div className="career-actions">
              <button
                className="quiet"
                disabled={page === 0 || inviteBusy}
                onClick={() => {
                  setPicked({});
                  setInviteShift("");
                  setPage(page - 1);
                }}
              >
                Önceki adaylar
              </button>
              <span>
                {page * 20 + 1}–{Math.min(data.total, (page + 1) * 20)} /{" "}
                {data.total}
              </span>
              <button
                className="quiet"
                disabled={(page + 1) * 20 >= data.total || inviteBusy}
                onClick={() => {
                  setPicked({});
                  setInviteShift("");
                  setPage(page + 1);
                }}
              >
                Sonraki adaylar
              </button>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
