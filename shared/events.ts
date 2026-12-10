export type EventItem = {
  id: number; title: string; date: string; endDate: string; time: string; category: string;
  memberIds: string; notes: string; location: string; repeat: string; notify: string;
};
export const EVENT_CATEGORIES = ["Family", "School", "Medical", "Travel", "Birthday", "Activity", "Home", "Other"] as const;
export const EVENT_COLORS: Record<string, string> = {
  Family: "#c2552d", School: "#3a6ea5", Medical: "#a63d52", Travel: "#2f6f5e",
  Birthday: "#b0832a", Activity: "#7a4f9a", Home: "#6b6657", Other: "#6b6657",
};
export const HEADS_UP = [
  { days: 1, label: "1 day" }, { days: 2, label: "2 days" }, { days: 3, label: "3 days" },
  { days: 7, label: "1 week" }, { days: 14, label: "2 weeks" }, { days: 30, label: "1 month" },
];

const d = (iso: string) => new Date(iso + "T12:00:00Z");
const p2 = (n: number) => String(n).padStart(2, "0");
const fmt = (x: Date) => `${x.getUTCFullYear()}-${p2(x.getUTCMonth() + 1)}-${p2(x.getUTCDate())}`;
export const addDays = (iso: string, n: number) => { const x = d(iso); x.setUTCDate(x.getUTCDate() + n); return fmt(x); };
export const diffDays = (a: string, b: string) => Math.round((d(b).getTime() - d(a).getTime()) / 86400000);

function addMonths(iso: string, n: number): string {
  const x = d(iso); const day = x.getUTCDate();
  x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + n);
  const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(day, last));
  return fmt(x);
}

/** Start dates of every occurrence of an event that overlaps [from, to]. */
export function occurrences(e: EventItem, from: string, to: string): string[] {
  const span = e.endDate && e.endDate > e.date ? diffDays(e.date, e.endDate) : 0;
  const out: string[] = [];
  const hit = (s: string) => s <= to && addDays(s, span) >= from;
  if (e.repeat === "weekly") {
    const k0 = Math.max(0, Math.ceil((diffDays(e.date, from) - span) / 7));
    for (let k = k0; k < k0 + 400; k++) {
      const s = addDays(e.date, k * 7);
      if (s > to) break;
      if (hit(s)) out.push(s);
    }
  } else if (e.repeat === "monthly" || e.repeat === "yearly") {
    const step = e.repeat === "monthly" ? 1 : 12;
    for (let k = 0; k < 1200; k++) {
      const s = addMonths(e.date, k * step);
      if (s > to) break;
      if (hit(s)) out.push(s);
    }
  } else if (hit(e.date)) out.push(e.date);
  return out;
}
export const startsOn = (e: EventItem, iso: string) => occurrences(e, iso, iso).includes(iso);
