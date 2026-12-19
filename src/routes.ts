export const tabs: Record<string, string[]> = {
  hr: [
    "home",
    "operations",
    "shifts",
    "applications",
    "pool",
    "attendance",
    "review",
    "messages",
    "reports",
  ],
  lead: [
    "home",
    "operations",
    "shifts",
    "attendance",
    "review",
    "messages",
    "reports",
  ],
  prepare: ["payroll", "bank", "reports"],
  approve: ["payroll", "bank", "reports"],
  worker: [
    "home",
    "jobs",
    "mine",
    "myApplications",
    "myOffers",
    "earnings",
    "profile",
    "notice",
    "messages",
  ],
  admin: ["home", "settings", "audit"],
  platform: ["settings"],
};

const prefixes: Record<string, string> = {
  worker: "app",
  hr: "otel",
  lead: "otel",
  admin: "otel",
  prepare: "finans",
  approve: "finans",
  gate: "kapi",
  platform: "platform",
};
const slugs: Record<string, string> = {
  jobs: "ilanlar",
  myApplications: "basvurular",
  myOffers: "teklifler",
  mine: "vardiyalar",
  earnings: "kazanc",
  profile: "profil",
  notice: "bildirimler",
  messages: "mesajlar",
  shifts: "vardiyalar",
  operations: "organizasyon",
  applications: "basvurular",
  pool: "adaylar",
  attendance: "puantaj",
  review: "incelemeler",
  reports: "raporlar",
  payroll: "bordro",
  bank: "mutabakat",
  settings: "ayarlar",
  audit: "denetim",
};
export function legacyListing(path: string) {
  const match =
    /^\/ilan\/([a-z0-9-]+)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i.exec(
      path,
    );
  return match ? { site: match[1], id: match[2].toLowerCase() } : undefined;
}
export function routeFor(role: string, page: string): string {
  const prefix = prefixes[role];
  if (!prefix) return "/";
  if (role === "gate") return "/kapi";
  const allowed = tabs[role];
  const next = allowed.includes(page) ? page : allowed[0];
  return "/" + prefix + (next === allowed[0] ? "" : "/" + slugs[next]);
}
export function workerListing(path: string) {
  return /^\/app\/ilanlar\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i.exec(
    path,
  )?.[1];
}
export function applicationListing(path: string) {
  return /^\/app\/basvurular\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i.exec(
    path,
  )?.[1];
}
export function conversationLink(path: string) {
  return /^\/(?:app|otel)\/mesajlar\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i.exec(
    path,
  )?.[1];
}
export function pageFor(role: string, pathname: string, site?: string): string {
  const allowed = tabs[role];
  if (role === "gate") return "gate";
  if (!allowed?.length) return "";
  if (
    conversationLink(pathname) &&
    allowed.includes("messages") &&
    pathname.startsWith("/" + prefixes[role] + "/")
  )
    return "messages";
  if (role === "worker" && applicationListing(pathname))
    return "myApplications";
  const old = legacyListing(pathname);
  if (
    role === "worker" &&
    ((old && old.site === site) || workerListing(pathname))
  )
    return "jobs";
  const clean = pathname.replace(/\/$/, "");
  return allowed.find((page) => routeFor(role, page) === clean) ?? allowed[0];
}
