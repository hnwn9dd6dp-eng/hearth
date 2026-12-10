import { store } from "./storage";
import { addDays, startsOn, occurrences } from "@shared/events";
import type { Reminder } from "@shared/schema";

const SERVER = "https://ntfy.sh";

export async function push(title: string, message: string, priority = 3, tags = "house") {
  const { topic } = store.notifySettings();
  const res = await fetch(`${SERVER}/${topic}`, {
    method: "POST",
    headers: { Title: title, Priority: String(priority), Tags: tags },
    body: message,
  });
  if (!res.ok) throw new Error(`ntfy ${res.status}`);
  store.setSetting("lastSent", new Date().toISOString());
}
const safe = (title: string, body: string, pr = 3, tags = "house") => push(title, body, pr, tags).catch((e) => console.error("push failed", e.message));

function localNow(tz: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short",
  }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  const hh = g("hour") === "24" ? "00" : g("hour");
  const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(g("weekday"));
  return { date: `${g("year")}-${g("month")}-${g("day")}`, hm: `${hh}:${g("minute")}`, dow };
}
const mins = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

export function reminderDue(r: Reminder, date: string, dow: number): boolean {
  if (!r.active || date < r.date) return false;
  switch (r.repeat) {
    case "daily": return true;
    case "weekdays": return dow < 5;
    case "weekly": return (r.days ? r.days.split(",") : [String(dowOf(r.date))]).includes(String(dow));
    case "monthly": return r.date.slice(8) === date.slice(8);
    case "yearly": return r.date.slice(5) === date.slice(5);
    default: return r.date === date;
  }
}
function dowOf(iso: string) { return (new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7; }

const inWindow = (nowM: number, startM: number, width = 120) => nowM - startM >= 0 && nowM - startM <= width;

export async function tick() {
  const cfg = store.notifySettings();
  if (!cfg.enabled) return;
  const { date, hm, dow } = localNow(cfg.tz);
  const nowM = mins(hm);
  // Quiet hours defer everything; items still go out if their window has not passed.
  if (cfg.quietOn) {
    const qs = mins(cfg.quietStart), qe = mins(cfg.quietEnd);
    const quiet = qs > qe ? nowM >= qs || nowM < qe : nowM >= qs && nowM < qe;
    if (quiet) return;
  }
  const members = new Map(store.members().map((m) => [m.id, m.name]));
  const done = new Set(store.logs(date, date).map((l) => l.choreId));

  if (cfg.prefChores) {
    for (const c of store.chores()) {
      if (!c.remind || c.paused || !c.timeOfDay || !c.days.split(",").includes(String(dow)) || done.has(c.id)) continue;
      const start = mins(c.timeOfDay) - (c.remindBefore || 0);
      const kid = members.get(c.memberId) ?? "Kid";
      if (inWindow(nowM, start) && !store.wasSent(`chore:${c.id}:${date}`)) {
        store.markSent(`chore:${c.id}:${date}`);
        const body = `${c.remindBefore ? `Coming up at ${c.timeOfDay}. ` : ""}${c.helper ? "Needs a parent to help. " : ""}${c.notes ? c.notes + " " : ""}Check it off in Hearth when done.`.trim();
        await safe(`${kid}: ${c.title}`, body, 3, "white_check_mark");
      } else if (c.nudge && inWindow(nowM, start + c.nudge, 180) && store.wasSent(`chore:${c.id}:${date}`) && !store.wasSent(`nudge:${c.id}:${date}`)) {
        store.markSent(`nudge:${c.id}:${date}`);
        await safe(`Still open: ${kid}, ${c.title}`, "This one has not been checked off yet.", 4, "hourglass_flowing_sand");
      }
    }
  }

  if (cfg.prefCustom) {
    for (const r of store.reminders()) {
      if (!reminderDue(r, date, dow) || !inWindow(nowM, mins(r.time || "08:00")) || store.wasSent(`rem:${r.id}:${date}`)) continue;
      store.markSent(`rem:${r.id}:${date}`);
      await safe(r.title, r.message || "Reminder from Hearth", r.priority, "bell");
    }
  }

  if (cfg.prefHeadsUp && inWindow(nowM, mins(cfg.digestTime)) && !store.wasSent(`headsup:${date}`)) {
    store.markSent(`headsup:${date}`);
    const lines: string[] = [];
    for (const e of store.events()) {
      for (const n of e.notify.split(",").filter(Boolean).map(Number)) {
        if (!startsOn(e, addDays(date, n))) continue;
        const when = n === 1 ? "tomorrow" : n === 7 ? "in 1 week" : n === 14 ? "in 2 weeks" : n === 30 ? "in 1 month" : `in ${n} days`;
        lines.push(`${e.title} ${when}${e.time ? ` at ${e.time}` : ""}${e.location ? ` (${e.location})` : ""}`);
      }
    }
    if (lines.length) await safe("Heads up", lines.slice(0, 8).join("\n"), 3, "calendar");
  }

  if (cfg.lookahead && dow === cfg.lookaheadDay && inWindow(nowM, mins(cfg.lookaheadTime)) && !store.wasSent(`lookahead:${date}`)) {
    store.markSent(`lookahead:${date}`);
    const from = addDays(date, 1), to = addDays(date, 7);
    const items: string[] = [];
    for (const e of store.events()) for (const o of occurrences(e, from, to)) items.push(`${o.slice(5)} ${e.title}${e.time ? ` ${e.time}` : ""}`);
    for (const t of store.todos()) if (!t.done && t.dueOn && t.dueOn >= from && t.dueOn <= to) items.push(`${t.dueOn.slice(5)} Home: ${t.title}`);
    items.sort();
    if (items.length) await safe("The week ahead", items.slice(0, 10).join("\n"), 3, "spiral_calendar");
  }

  if (cfg.prefDigest && inWindow(nowM, mins(cfg.digestTime)) && !store.wasSent(`digest:${date}`)) {
    store.markSent(`digest:${date}`);
    const due = store.todos().filter((t) => !t.done && t.dueOn && t.dueOn <= date);
    const items = store.shopping().filter((s) => !s.done).length;
    if (due.length > 0) {
      const lines = due.slice(0, 6).map((t) => `${t.dueOn < date ? "Overdue" : "Today"}: ${t.title}${t.memberId ? ` (${members.get(t.memberId)})` : ""}`);
      await safe("Home to-dos for today", lines.join("\n") + (items ? `\n${items} items on shopping lists` : ""), 3, "house");
    }
  }
}

export function startNotifier() {
  setInterval(() => { tick().catch((e) => console.error("tick", e)); }, 30000);
}
