import { ArrowRight, ClipboardCheck, Wallet, CircleAlert } from "lucide-react";
import { money, type Obj } from "../../controls";

export function FinanceBrief({
  c,
  navigate,
}: {
  c: Obj;
  navigate: (p: string) => void;
}) {
  const periods = c.rows.filter((r: Obj) => r.kind === "period");
  const batches = c.rows.filter((r: Obj) => r.kind === "batch");
  const payments = c.rows.filter((r: Obj) => r.kind === "pay");
  const approve = c.user.role === "approve";
  const waitingPeriods = periods.filter((r: Obj) =>
    approve ? r.state === "review" : ["draft", "review"].includes(r.state),
  ).length;
  const waitingBatches = batches.filter((r: Obj) =>
    approve
      ? r.state === "preparing"
      : ["approved", "sent", "review"].includes(r.state),
  ).length;
  const failures = c.rows.filter(
    (r: Obj) => r.kind === "transfer" && r.state === "failed",
  ).length;
  return (
    <section
      className="hotel-finance-brief"
      aria-labelledby="finance-brief-title"
    >
      <div>
        <p className="hotel-eyebrow">Örnek finans çalışma alanı</p>
        <h2 id="finance-brief-title">
          {approve ? "Bağımsız finans onayı" : "Bordro ve ödeme hazırlığı"}
        </h2>
        <p>
          {approve
            ? "Dönemleri ve ödeme gruplarını hazırlayandan ayrı olarak kontrol edin."
            : "Dönemleri hazırlayın, kesintileri ve sonuç dosyalarını izleyin."}
        </p>
      </div>
      <div className="hotel-finance-grid">
        <div>
          <ClipboardCheck aria-hidden="true" />
          <strong>{waitingPeriods}</strong>
          <span>
            {approve ? "Onay bekleyen dönem" : "Hazırlıkta / incelemede dönem"}
          </span>
        </div>
        <button
          type="button"
          className="quiet"
          onClick={() => navigate("bank")}
        >
          <Wallet aria-hidden="true" />
          <strong>{waitingBatches}</strong>
          <span>
            {approve
              ? "Onay bekleyen ödeme grubu"
              : "Mutabakat takibindeki grup"}
          </span>
          <ArrowRight aria-hidden="true" />
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => navigate("bank")}
        >
          <CircleAlert aria-hidden="true" />
          <strong>{failures}</strong>
          <span>Başarısız örnek ödeme satırı</span>
          <ArrowRight aria-hidden="true" />
        </button>
        <div>
          <Wallet aria-hidden="true" />
          <strong>
            {money(
              payments.reduce(
                (sum: number, row: Obj) => sum + (Number(row.data.net) || 0),
                0,
              ),
            )}
          </strong>
          <span>
            Görünen net bordro satırlarının toplamı · durumdan bağımsız
          </span>
        </div>
      </div>
      <small>
        Yalnız yetkili tesisin mevcut kayıtlarıdır. Örnek gönderim gerçek ödeme
        değildir.
      </small>
    </section>
  );
}
