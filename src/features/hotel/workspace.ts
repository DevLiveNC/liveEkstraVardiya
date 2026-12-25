/** Navigation labels organize existing routes; authorization is still enforced by tabs and the server. */
const groups = [
  { title: "GENEL", pages: ["home"] },
  { title: "İŞE ALIM", pages: ["operations", "applications", "pool"] },
  { title: "OPERASYON", pages: ["shifts", "attendance", "review", "messages"] },
  {
    title: "YÖNETİM",
    pages: ["payroll", "bank", "reports", "settings", "audit"],
  },
] as const;

export function hotelNavigation(allowed: readonly string[]) {
  return groups
    .map(({ title, pages }) => ({
      title,
      pages: pages.filter((page) => allowed.includes(page)),
    }))
    .filter((group) => group.pages.length);
}

type Metrics = Record<string, number>;
type QueueItem = {
  key: string;
  title: string;
  explanation: string;
  page: string;
  tone: "attention" | "neutral";
};

const queue: QueueItem[] = [
  {
    key: "pendingShifts",
    title: "Yayın onayı bekliyor",
    explanation: "Talepleri ve personel koşullarını kontrol edin.",
    page: "operations",
    tone: "attention",
  },
  {
    key: "applicants",
    title: "İncelenecek başvuru",
    explanation: "Adayları değerlendirin; uygun kişilere teklif gönderin.",
    page: "applications",
    tone: "neutral",
  },
  {
    key: "pendingSheets",
    title: "Puantaj kontrolü",
    explanation: "İşlenen giriş, çıkış ve süre kayıtlarını inceleyin.",
    page: "attendance",
    tone: "attention",
  },
  {
    key: "pendingReviews",
    title: "Açık inceleme",
    explanation: "İstisna ve itirazları yetkili olarak sonuçlandırın.",
    page: "review",
    tone: "attention",
  },
];

export function hotelQueue(metrics: Metrics, allowed: readonly string[]) {
  return queue
    .filter(
      ({ key, page }) =>
        allowed.includes(page) && Number.isFinite(metrics[key]),
    )
    .map((item) => ({ ...item, value: metrics[item.key] }));
}

export function staffingCoverage(capacity: number, confirmed: number) {
  return {
    capacity,
    confirmed,
    open: Math.max(0, capacity - confirmed),
    percent:
      capacity > 0
        ? Math.min(100, Math.round((100 * confirmed) / capacity))
        : null,
  };
}

export type HotelScope = { from: string; to: string; department: string };
export function drilldown(scope: HotelScope) {
  return {
    // The existing detail views accept a single date, not a range.
    date: scope.from === scope.to ? scope.from : "",
    unit: scope.department,
  };
}
