import { useState, useEffect, type ReactNode } from "react";
import { api, at, Empty, type Obj } from "../../controls";
import { Line, Panel } from "../../ui/Panel";

export function TalentPool({
  edit,
  invite,
  review,
  revision,
}: {
  edit: (r: Obj) => void;
  invite: (r: Obj, choices: Record<string, string>) => void;
  review: (r: Obj) => ReactNode;
  revision: number;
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
        <button>Filtrele</button>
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
          {!data.rows.length && <Empty />}
          {data.rows.map((r: Obj) => (
            <Line
              key={r.id}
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
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Önceki adaylar
              </button>
              <span>
                {page * 20 + 1}–{Math.min(data.total, (page + 1) * 20)} /{" "}
                {data.total}
              </span>
              <button
                className="quiet"
                disabled={(page + 1) * 20 >= data.total}
                onClick={() => setPage(page + 1)}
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
