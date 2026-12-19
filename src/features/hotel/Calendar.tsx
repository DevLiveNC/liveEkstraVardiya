import { useState } from "react";
import { at, dt, Empty, when, type Obj } from "../../controls";
import { states } from "../../tr";
import { Panel } from "../../ui/Panel";

export function ShiftCalendar({
  rows,
  assignments,
  now,
  member,
  mayMove,
  move,
}: {
  rows: Obj[];
  assignments: Obj[];
  now: number;
  member: (id: string) => string;
  mayMove: boolean;
  move: (row: Obj, change?: { start: number; end: number }) => void;
}) {
  const [offset, setOffset] = useState(0),
    [mode, setMode] = useState<"day" | "week" | "month">("week"),
    [employee, setEmployee] = useState("");
  const focus = dt(now).plus(
    mode === "month"
      ? { months: offset }
      : mode === "week"
        ? { weeks: offset }
        : { days: offset },
  );
  const first = focus.startOf(
    mode === "week" ? "week" : mode === "month" ? "month" : "day",
  );
  const count =
    mode === "week" ? 7 : mode === "month" ? (focus.daysInMonth ?? 30) : 1;
  const byEmployee = employee
    ? new Set(
        assignments
          .filter((r) => r.worker === employee && r.state === "active")
          .map((r) => r.parent),
      )
    : null;
  const filtered = rows.filter((r) => !byEmployee || byEmployee.has(r.id));
  const people = [
    ...new Set(
      assignments.filter((r) => r.state === "active").map((r) => r.worker),
    ),
  ];
  const end = first.plus({ days: count });
  const inRange = filtered.filter(
    (r) => r.data.start < end.toMillis() && r.data.end > first.toMillis(),
  );
  const moves = (r: Obj) =>
    mayMove && ["published", "full"].includes(r.state) && r.data.start > now;
  function drop(id: string, day: number) {
    const row = rows.find((r) => r.id === id);
    if (!row || !moves(row)) return;
    const dest = dt(day),
      base = dt(row.data.start).startOf("day"),
      diff = Math.round(dest.diff(base, "days").days);
    if (diff === 0) return;
    move(row, {
      start: dt(row.data.start).plus({ days: diff }).toMillis(),
      end: dt(row.data.end).plus({ days: diff }).toMillis(),
    });
  }
  return (
    <Panel
      title="Planlama takvimi"
      extra={
        <label>
          Görünüm
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as typeof mode);
              setOffset(0);
            }}
          >
            <option value="day">Gün</option>
            <option value="week">Hafta</option>
            <option value="month">Ay</option>
          </select>
        </label>
      }
    >
      <div className="calendar-toolbar">
        <button
          className="quiet"
          type="button"
          onClick={() => setOffset(offset - 1)}
        >
          Önceki dönem
        </button>
        <strong aria-live="polite">
          {first.toFormat("dd LLL yyyy")}
          {count > 1
            ? " – " + end.minus({ days: 1 }).toFormat("dd LLL yyyy")
            : ""}
        </strong>
        <button
          className="quiet"
          type="button"
          onClick={() => setOffset(offset + 1)}
        >
          Sonraki dönem
        </button>
        <button className="quiet" type="button" onClick={() => setOffset(0)}>
          Bugüne dön
        </button>
        <label>
          Çalışan
          <select
            value={employee}
            onChange={(e) => setEmployee(e.target.value)}
          >
            <option value="">Tümü</option>
            {people.map((id) => (
              <option key={id} value={id}>
                {member(id)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!inRange.length && <Empty />}
      <div className={"plan-calendar is-" + mode}>
        {Array.from({ length: count }, (_, i) => {
          const day = first.plus({ days: i }),
            start = day.toMillis(),
            end = day.plus({ days: 1 }).toMillis();
          const current = inRange.filter(
            (r) => r.data.start < end && r.data.end > start,
          );
          return (
            <section
              aria-label={day.toFormat("dd LLL yyyy")}
              key={start}
              onDragOver={(e) => {
                if (
                  mayMove &&
                  e.dataTransfer.types.includes("application/x-livestaff-shift")
                )
                  e.preventDefault();
              }}
              onDrop={(e) => {
                if (!mayMove) return;
                const id = e.dataTransfer.getData(
                  "application/x-livestaff-shift",
                );
                if (id) {
                  e.preventDefault();
                  drop(id, start);
                }
              }}
            >
              <h3>{day.toFormat("ccc d LLL")}</h3>
              {!current.length && <small>Planlanmış vardiya yok</small>}
              {current.map((r) => {
                const filled = assignments.filter(
                  (a) => a.parent === r.id && a.state === "active",
                ).length;
                return (
                  <article
                    key={r.id}
                    draggable={moves(r)}
                    onDragStart={(e) => {
                      if (moves(r)) {
                        e.dataTransfer.setData(
                          "application/x-livestaff-shift",
                          r.id,
                        );
                        e.dataTransfer.effectAllowed = "move";
                      }
                    }}
                  >
                    <strong>{r.data.title}</strong>
                    <small>{when(r.data)}</small>
                    <small>
                      {filled} / {r.data.capacity} dolu ·{" "}
                      {states[r.state] ?? r.state}
                    </small>
                    {r.data.start < start && <small>Önceki günden devam</small>}
                    {moves(r) && (
                      <button className="quiet" onClick={() => move(r)}>
                        Tarihi değiştir
                      </button>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
      {mayMove && (
        <p className="calendar-hint">
          Taşımak için vardiyayı güne sürükleyin veya “Tarihi değiştir”i
          kullanın. Teyit vermeden takvim değişmez.
        </p>
      )}
      <small>
        Saat dilimi: {dt(now).zoneName} · Bugün {at(now, "dd LLL yyyy")}
      </small>
    </Panel>
  );
}
