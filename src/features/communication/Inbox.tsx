import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, at, Empty, type Obj } from "../../controls";
import { Line, Panel } from "../../ui/Panel";

export function Inbox({
  role,
  site,
  active,
  open,
  onUpdate,
}: {
  role: string;
  site: string;
  active?: string;
  open: (id?: string) => void;
  onUpdate: (n: number) => void;
}) {
  const [data, setData] = useState<Obj>(),
    [thread, setThread] = useState<Obj>(),
    [q, setQ] = useState(""),
    [search, setSearch] = useState(""),
    [draft, setDraft] = useState(""),
    [announcement, setAnnouncement] = useState(""),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0),
    [online, setOnline] = useState(navigator.onLine),
    [more, setMore] = useState<Obj[]>([]),
    [moreCursor, setMoreCursor] = useState<string>();
  const pending = useRef<
      { id: string; body: string; nonce: string } | undefined
    >(undefined),
    announcementId = useRef<{ body: string; nonce: string } | undefined>(
      undefined,
    ),
    read = useRef("");
  const refresh = () => setRevision((r) => r + 1);
  useEffect(() => {
    const up = () => {
      setOnline(true);
      refresh();
    };
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  useEffect(() => {
    setThread(undefined);
    setMore([]);
    setMoreCursor(undefined);
    setDraft("");
    setError("");
    read.current = "";
  }, [active]);
  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!navigator.onLine || document.hidden) return;
      try {
        const list = await api("conversations?q=" + encodeURIComponent(search));
        if (!mounted) return;
        if (!list) throw Error("Oturumunuzu tekrar açın.");
        setData(list);
        if (!search)
          onUpdate(list.rows.reduce((n: number, r: Obj) => n + r.unread, 0));
        if (active) {
          const latest = await api("conversation/" + active);
          if (!mounted) return;
          if (!latest) throw Error("Oturumunuzu tekrar açın.");
          setThread(latest);
          const last = latest.rows.at(-1)?.id;
          if (last && read.current !== last) {
            const result = await api("act", {
              action: "chatRead",
              id: active,
              through: last,
            });
            if (!mounted) return;
            if (result) read.current = last;
          }
        }
      } catch (e) {
        if (mounted) setError((e as Error).message);
      }
    }
    void load();
    const timer = window.setInterval(load, 7000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [active, search, revision, site, onUpdate]);
  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !active || !online || busy) return;
    const prior = pending.current;
    const nonce =
      prior?.id === active && prior.body === body
        ? prior.nonce
        : crypto.randomUUID();
    pending.current = { id: active, body, nonce };
    setBusy("send");
    setError("");
    try {
      if (!(await api("act", { action: "chatSend", id: active, nonce, body })))
        throw Error("Oturumunuzu tekrar açın.");
      setDraft("");
      pending.current = undefined;
      refresh();
    } catch {
      setError("Mesaj teyidi alınamadı. Aynı mesajı tekrar gönderebilirsiniz.");
    } finally {
      setBusy("");
    }
  }
  async function older() {
    if (!active || busy) return;
    const before = moreCursor ?? thread?.earlier;
    if (!before) return;
    setBusy("history");
    try {
      const data = await api("conversation/" + active + "?before=" + before);
      if (!data) throw Error("Oturumunuzu tekrar açın.");
      setMore((r) => [...data.rows, ...r]);
      setMoreCursor(data.earlier ?? "0");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function command(payload: Obj, next?: (r: Obj) => void) {
    if (!online || busy) return;
    setBusy("command");
    setError("");
    try {
      const r = await api("act", payload);
      if (!r) throw Error("Oturumunuzu tekrar açın.");
      next?.(r);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <Panel
        title="Mesajlar"
        extra={
          role === "worker" && (
            <button
              className="quiet"
              disabled={!online || Boolean(busy)}
              onClick={() =>
                void command({ action: "chatOpen" }, (r) => open(r.id))
              }
            >
              Tesis desteği
            </button>
          )
        }
      >
        {!online && (
          <p role="status">
            Bağlantı yok; gönderim yapılmıyor. Yazdığınız metin bu ekranda
            kalır.
          </p>
        )}
        {error && (
          <p role="alert">
            {error}{" "}
            <button
              className="quiet"
              disabled={!online}
              onClick={() => {
                setError("");
                refresh();
              }}
            >
              Bağlantıyı yeniden dene
            </button>
          </p>
        )}
        <form
          className="career-actions"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q);
          }}
        >
          <label>
            Konuşma veya mesaj ara
            <input
              value={q}
              maxLength={80}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <button className="quiet">Ara</button>
        </form>
        {!data && online && !error && (
          <p role="status">Konuşmalar yükleniyor…</p>
        )}
        {data &&
          (!data.rows.length ? (
            <Empty />
          ) : (
            data.rows.map((r: Obj) => (
              <Line
                key={r.id}
                name={r.topic}
                info={
                  r.name +
                  " · " +
                  at(r.updated) +
                  (r.unread ? " · " + r.unread + " okunmamış" : "")
                }
              >
                <button
                  className="quiet"
                  onClick={() => open(r.id)}
                  aria-current={active === r.id ? "true" : undefined}
                >
                  Konuşmayı aç
                </button>
              </Line>
            ))
          ))}
      </Panel>
      {active && (
        <Panel title={thread?.topic ?? "Konuşma"}>
          {!thread && !error && <p role="status">Mesajlar yükleniyor…</p>}
          {thread && (
            <>
              {(moreCursor ?? thread.earlier) && moreCursor !== "0" && (
                <button
                  className="quiet"
                  disabled={!online || Boolean(busy)}
                  onClick={() => void older()}
                >
                  Önceki mesajlar
                </button>
              )}
              <ol className="conversation">
                {[...more, ...thread.rows].map((r: Obj) => (
                  <li className={r.mine ? "mine" : ""} key={r.id}>
                    <p>{r.body}</p>
                    <small>
                      {at(r.created)}
                      {r.mine ? " · " + (r.seen ? "Okundu" : "Gönderildi") : ""}
                    </small>
                  </li>
                ))}
              </ol>
              {!thread.rows.length && <Empty />}
              <form className="career-form" onSubmit={(e) => void send(e)}>
                <label>
                  Mesajınız
                  <textarea
                    value={draft}
                    maxLength={1200}
                    required
                    rows={2}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                </label>
                <button disabled={!online || Boolean(busy) || !draft.trim()}>
                  {busy === "send" ? "Gönderiliyor…" : "Mesajı gönder"}
                </button>
              </form>
            </>
          )}
        </Panel>
      )}
      {role === "worker" && data && (
        <Panel title="Bildirim tercihi">
          <label className="check">
            <input
              type="checkbox"
              checked={data.announcements}
              disabled={!online || Boolean(busy)}
              onChange={(e) =>
                void command({
                  action: "notifyPrefs",
                  announcements: e.target.checked,
                })
              }
            />{" "}
            Tesis duyurularını göster
          </label>
          <p>Vardiya, puantaj ve ödeme bildirimleri bu tercihten etkilenmez.</p>
        </Panel>
      )}
      {role === "hr" && (
        <Panel title="Tesis duyurusu">
          <form
            className="career-form"
            onSubmit={(e) => {
              e.preventDefault();
              const body = announcement.trim();
              if (!body) return;
              const nonce =
                announcementId.current?.body === body
                  ? announcementId.current.nonce
                  : crypto.randomUUID();
              announcementId.current = { body, nonce };
              void command({ action: "announcement", nonce, body }, () => {
                setAnnouncement("");
                announcementId.current = undefined;
              });
            }}
          >
            <label>
              Duyuru metni
              <textarea
                value={announcement}
                maxLength={400}
                rows={2}
                onChange={(e) => setAnnouncement(e.target.value)}
              />
            </label>
            <button disabled={!online || !announcement.trim() || Boolean(busy)}>
              Uygulama içi duyuruyu yayınla
            </button>
          </form>
        </Panel>
      )}
    </>
  );
}
