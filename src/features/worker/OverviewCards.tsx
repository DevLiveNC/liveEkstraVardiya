import { Badge, money } from "../../controls";
import { workerOverview } from "./overview";

export function OverviewCards({
  summary,
  go,
}: {
  summary: ReturnType<typeof workerOverview>;
  go: (page: string) => void;
}) {
  return (
    <section className="worker-overview" aria-label="Çalışan özeti">
      <div className="worker-shortcuts">
        <button className="quiet" onClick={() => go("myApplications")}>
          <strong>{summary.applications}</strong>
          <span>Aktif başvuru</span>
        </button>
        <button className="quiet" onClick={() => go("mine")}>
          <strong>{summary.upcoming}</strong>
          <span>Yaklaşan vardiya</span>
        </button>
        <button className="quiet" onClick={() => go("jobs")}>
          <strong>{summary.listed}</strong>
          <span>Açık ilan</span>
        </button>
        <button className="quiet" onClick={() => go("notice")}>
          <strong>{summary.notices}</strong>
          <span>Bildirim</span>
        </button>
      </div>
      <div className="worker-money">
        <div>
          <small>Tahmini · kesinti öncesi</small>
          <strong>{money(summary.estimated)}</strong>
        </div>
        <div>
          <small>Onaylı · henüz ödenmedi</small>
          <strong>{money(summary.approved)}</strong>
        </div>
        <div>
          <small>Ödenen · test bankası</small>
          <strong>{money(summary.paid)}</strong>
        </div>
        <button className="quiet" onClick={() => go("earnings")}>
          Kazanç ayrıntıları
        </button>
      </div>
      <div className="worker-profile-summary">
        <span>
          {summary.profile
            ? "Tesis profili"
            : "Tesis profili henüz doldurulmadı"}
        </span>
        {summary.profile && <Badge state={summary.profile} />}
        <button className="quiet" onClick={() => go("profile")}>
          Profilime git
        </button>
      </div>
    </section>
  );
}
