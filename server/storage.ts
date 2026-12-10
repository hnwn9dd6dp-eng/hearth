import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import type { EventItem } from "@shared/events";
import type { Reminder } from "@shared/schema";
import type { Member, Chore, ChoreLog, Todo, ShopItem, Activity } from "@shared/schema";

const dataDir = process.env.DATA_DIR || ".";
fs.mkdirSync(dataDir, { recursive: true });
const dbFile = path.join(dataDir, "data.db");
// First start on a new host: copy the bundled snapshot of the family's data, if there is one.
if (!fs.existsSync(dbFile) && fs.existsSync("seed/data.db")) fs.copyFileSync("seed/data.db", dbFile);
const sqlite = new Database(dbFile);
sqlite.pragma("journal_mode = WAL");

sqlite.exec(`
CREATE TABLE IF NOT EXISTS members (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, role TEXT NOT NULL, color TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS chores (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, memberId INTEGER NOT NULL, days TEXT NOT NULL, points INTEGER NOT NULL DEFAULT 1, timeOfDay TEXT NOT NULL DEFAULT '', remind INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS chore_log (id INTEGER PRIMARY KEY AUTOINCREMENT, choreId INTEGER NOT NULL, date TEXT NOT NULL, doneBy INTEGER, UNIQUE(choreId, date));
CREATE TABLE IF NOT EXISTS todos (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, area TEXT NOT NULL, memberId INTEGER, dueOn TEXT NOT NULL DEFAULT '', repeat TEXT NOT NULL DEFAULT 'none', done INTEGER NOT NULL DEFAULT 0, doneOn TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS shopping (id INTEGER PRIMARY KEY AUTOINCREMENT, list TEXT NOT NULL, name TEXT NOT NULL, qty TEXT NOT NULL DEFAULT '', done INTEGER NOT NULL DEFAULT 0, addedBy INTEGER);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, date TEXT NOT NULL, endDate TEXT NOT NULL DEFAULT '', time TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'Family', memberIds TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '', repeat TEXT NOT NULL DEFAULT 'none', notify TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS reminders (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, message TEXT NOT NULL DEFAULT '', date TEXT NOT NULL, time TEXT NOT NULL DEFAULT '08:00', repeat TEXT NOT NULL DEFAULT 'none', days TEXT NOT NULL DEFAULT '', priority INTEGER NOT NULL DEFAULT 3, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notif_sent (key TEXT PRIMARY KEY, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, who TEXT NOT NULL, text TEXT NOT NULL);
`);

function iso(offset: number) {
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + offset);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function seed() {
  if ((sqlite.prepare("SELECT COUNT(*) c FROM members").get() as any).c > 0) return;
  const m = sqlite.prepare("INSERT INTO members (name, role, color) VALUES (?,?,?)");
  const ids = [
    m.run("Wade", "parent", "#2f6f5e").lastInsertRowid,
    m.run("Rebecca", "parent", "#3a6ea5").lastInsertRowid,
    m.run("Kane", "kid", "#c2552d").lastInsertRowid,
    m.run("Cotten", "kid", "#b0832a").lastInsertRowid,
    m.run("Briar", "kid", "#7a4f9a").lastInsertRowid,
  ].map(Number);
  const [, , maya, theo, june] = ids;
  const c = sqlite.prepare("INSERT INTO chores (title, memberId, days, points, timeOfDay, remind) VALUES (?,?,?,?,?,?)");
  const all = "0,1,2,3,4,5,6", wk = "0,1,2,3,4";
  [
    ["Make bed", maya, all, 1, "07:30", 0], ["Unload dishwasher", maya, "0,2,4", 2, "16:00", 1],
    ["Homework before screens", maya, wk, 2, "17:00", 1], ["Take out recycling", maya, "2", 3, "18:00", 1],
    ["Make bed", theo, all, 1, "07:30", 0], ["Feed the dog", theo, all, 2, "07:15", 1],
    ["Set the table", theo, "0,1,2,3,4,6", 1, "18:00", 0], ["Tidy playroom", theo, "5", 3, "10:00", 1],
    ["Make bed", june, all, 1, "07:30", 0], ["Put away shoes and backpack", june, wk, 1, "15:30", 0],
    ["Water the porch plants", june, "1,4", 2, "17:00", 1], ["Pick up toys", june, all, 1, "19:00", 0],
  ].forEach((r) => c.run(...(r as [string, number, string, number, string, number])));
  const t = sqlite.prepare("INSERT INTO todos (title, area, memberId, dueOn, repeat, done, doneOn, notes) VALUES (?,?,?,?,?,?,?,?)");
  [
    ["Change HVAC filter (20x25x1)", "HVAC", ids[1], iso(-2), "quarterly", 0, "", "Spare filters are on the garage shelf."],
    ["Clean gutters, back of house", "Exterior", ids[0], iso(3), "yearly", 0, "", "Ladder is in the shed."],
    ["Schedule furnace tune-up", "HVAC", ids[1], iso(6), "yearly", 0, "", "Call before the holiday rush."],
    ["Mulch front beds", "Yard", ids[0], iso(14), "yearly", 0, "", ""],
    ["Test smoke and CO detectors", "Bedrooms", ids[0], iso(9), "quarterly", 0, "", "Swap batteries on any that chirp."],
    ["Renew vehicle registration (minivan)", "Vehicles", ids[1], iso(11), "yearly", 0, "", ""],
    ["Run the garbage disposal cleaner", "Kitchen", ids[1], iso(1), "monthly", 0, "", ""],
    ["Declutter garage corner", "Garage", ids[0], iso(20), "none", 0, "", "Donate the old bikes."],
    ["Pressure wash driveway", "Exterior", ids[0], iso(-12), "yearly", 1, iso(-9), ""],
    ["Pay property tax installment", "Admin", ids[1], iso(28), "yearly", 0, "", ""],
  ].forEach((r) => t.run(...(r as any[])));
  const s = sqlite.prepare("INSERT INTO shopping (list, name, qty, done, addedBy) VALUES (?,?,?,?,?)");
  [
    ["Groceries", "Milk", "2 gal", 0], ["Groceries", "Bananas", "", 0], ["Groceries", "Sandwich bread", "", 0],
    ["Groceries", "Chicken thighs", "3 lb", 0], ["Groceries", "Apples", "6", 1], ["Groceries", "Shredded cheese", "", 0],
    ["Costco", "Paper towels", "", 0], ["Costco", "Dishwasher pods", "", 0], ["Costco", "Frozen berries", "", 0],
    ["Hardware", "20x25x1 furnace filters", "2", 0], ["Hardware", "Weatherstrip for back door", "", 0],
    ["School & Kids", "Poster board for science fair", "2", 0], ["School & Kids", "Glue sticks", "", 0],
  ].forEach((r) => s.run(r[0], r[1], r[2], r[3], r[0] === "Groceries" ? ids[1] : ids[0]));
  sqlite.prepare("INSERT INTO activity (at, who, text) VALUES (?,?,?)").run(new Date().toISOString(), "Wade", "set up the household");
}
for (const [col, def] of [["category", "TEXT NOT NULL DEFAULT 'Other'"], ["notes", "TEXT NOT NULL DEFAULT ''"], ["helper", "INTEGER NOT NULL DEFAULT 0"], ["paused", "INTEGER NOT NULL DEFAULT 0"], ["remindBefore", "INTEGER NOT NULL DEFAULT 0"], ["nudge", "INTEGER NOT NULL DEFAULT 0"]]) {
  try { sqlite.exec(`ALTER TABLE chores ADD COLUMN ${col} ${def}`); } catch { /* already there */ }
}
seed();
if (!getSetting("eventsSeeded", "")) {
  const ins = sqlite.prepare("INSERT INTO events (title, date, time, category, notify, location, notes) VALUES (?,?,?,?,?,?,?)");
  if ((sqlite.prepare("SELECT COUNT(*) c FROM events").get() as any).c === 0) {
    ins.run("Example: Dentist, Cotten and Briar", iso(8), "15:00", "Medical", "7,1", "", "Delete or edit this example. Heads-up notices go out 1 week and 1 day before.");
    ins.run("Example: School winter break begins", iso(10), "", "School", "7", "", "");
  }
  sqlite.prepare("INSERT INTO settings (key,value) VALUES ('eventsSeeded','1') ON CONFLICT(key) DO NOTHING").run();
}

const now = () => new Date().toISOString();
function log(who: string, text: string) {
  sqlite.prepare("INSERT INTO activity (at, who, text) VALUES (?,?,?)").run(now(), who || "Someone", text);
  sqlite.prepare("DELETE FROM activity WHERE id NOT IN (SELECT id FROM activity ORDER BY id DESC LIMIT 60)").run();
}

const fields = (table: string, data: Record<string, any>, allowed: string[]) =>
  Object.keys(data).filter((k) => allowed.includes(k) && data[k] !== undefined);

function insert<T>(table: string, data: Record<string, any>, allowed: string[]): T {
  const k = fields(table, data, allowed);
  const r = sqlite.prepare(`INSERT INTO ${table} (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`).run(...k.map((x) => data[x]));
  return sqlite.prepare(`SELECT * FROM ${table} WHERE id=?`).get(r.lastInsertRowid) as T;
}
function update<T>(table: string, id: number, data: Record<string, any>, allowed: string[]): T | undefined {
  const k = fields(table, data, allowed);
  if (k.length) sqlite.prepare(`UPDATE ${table} SET ${k.map((x) => `${x}=?`).join(",")} WHERE id=?`).run(...k.map((x) => data[x]), id);
  return sqlite.prepare(`SELECT * FROM ${table} WHERE id=?`).get(id) as T | undefined;
}
const del = (table: string, id: number) => sqlite.prepare(`DELETE FROM ${table} WHERE id=?`).run(id).changes > 0;

const A = {
  members: ["name", "role", "color"],
  chores: ["title", "memberId", "days", "points", "timeOfDay", "remind", "category", "notes", "helper", "paused", "remindBefore", "nudge"],
  todos: ["title", "area", "memberId", "dueOn", "repeat", "done", "doneOn", "notes"],
  shopping: ["list", "name", "qty", "done", "addedBy"],
  reminders: ["title", "message", "date", "time", "repeat", "days", "priority", "active"],
  events: ["title", "date", "endDate", "time", "category", "memberIds", "notes", "location", "repeat", "notify"],
};

function getSetting(k: string, d: string) {
  const r = sqlite.prepare("SELECT value FROM settings WHERE key=?").get(k) as { value: string } | undefined;
  return r ? r.value : d;
}
function setSetting(k: string, v: string) {
  sqlite.prepare("INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k, v);
}
if (!getSetting("ntfyTopic", "")) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let t = "hearth-";
  for (let i = 0; i < 14; i++) t += chars[Math.floor(Math.random() * chars.length)];
  setSetting("ntfyTopic", t);
}

export const store = {
  getSetting, setSetting,
  wasSent: (k: string) => !!sqlite.prepare("SELECT 1 FROM notif_sent WHERE key=?").get(k),
  markSent: (k: string) => {
    sqlite.prepare("INSERT OR IGNORE INTO notif_sent (key, at) VALUES (?,?)").run(k, new Date().toISOString());
    sqlite.prepare("DELETE FROM notif_sent WHERE at < ?").run(new Date(Date.now() - 3 * 86400000).toISOString());
  },
  reminders: () => sqlite.prepare("SELECT * FROM reminders ORDER BY date, time").all() as Reminder[],
  addReminder: (d: any) => insert<Reminder>("reminders", d, A.reminders),
  updateReminder: (id: number, d: any) => update<Reminder>("reminders", id, d, A.reminders),
  delReminder: (id: number) => del("reminders", id),
  events: () => sqlite.prepare("SELECT * FROM events ORDER BY date, time").all() as EventItem[],
  addEvent: (d: any) => insert<EventItem>("events", d, A.events),
  updateEvent: (id: number, d: any) => update<EventItem>("events", id, d, A.events),
  delEvent: (id: number) => del("events", id),
  goals: () => {
    const rows = sqlite.prepare("SELECT key, value FROM settings WHERE key LIKE 'goal:%'").all() as { key: string; value: string }[];
    return rows.map((r) => ({ memberId: Number(r.key.slice(5)), ...JSON.parse(r.value) }));
  },
  setGoal: (memberId: number, stars: number, reward: string) => {
    if (stars <= 0) sqlite.prepare("DELETE FROM settings WHERE key=?").run(`goal:${memberId}`);
    else setSetting(`goal:${memberId}`, JSON.stringify({ stars, reward }));
  },
  notifySettings: () => ({
    topic: getSetting("ntfyTopic", ""), enabled: getSetting("notifyEnabled", "1") === "1",
    tz: getSetting("tz", "America/Chicago"), digestTime: getSetting("digestTime", "07:30"),
    lastSent: getSetting("lastSent", ""), lookahead: getSetting("lookahead", "1") === "1",
    lookaheadTime: getSetting("lookaheadTime", "18:00"), lookaheadDay: Number(getSetting("lookaheadDay", "6")),
    prefChores: getSetting("prefChores", "1") === "1", prefHeadsUp: getSetting("prefHeadsUp", "1") === "1",
    prefDigest: getSetting("prefDigest", "1") === "1", prefCustom: getSetting("prefCustom", "1") === "1",
    quietOn: getSetting("quietOn", "1") === "1", quietStart: getSetting("quietStart", "21:30"), quietEnd: getSetting("quietEnd", "06:30"),
  }),
  log,
  members: () => sqlite.prepare("SELECT * FROM members ORDER BY id").all() as Member[],
  addMember: (d: any) => insert<Member>("members", d, A.members),
  updateMember: (id: number, d: any) => update<Member>("members", id, d, A.members),
  delMember: (id: number) => {
    sqlite.prepare("DELETE FROM chore_log WHERE choreId IN (SELECT id FROM chores WHERE memberId=?)").run(id);
    sqlite.prepare("DELETE FROM chores WHERE memberId=?").run(id);
    sqlite.prepare("UPDATE todos SET memberId=NULL WHERE memberId=?").run(id);
    return del("members", id);
  },
  chores: () => sqlite.prepare("SELECT * FROM chores ORDER BY memberId, timeOfDay, id").all() as Chore[],
  addChore: (d: any) => insert<Chore>("chores", d, A.chores),
  updateChore: (id: number, d: any) => update<Chore>("chores", id, d, A.chores),
  delChore: (id: number) => { sqlite.prepare("DELETE FROM chore_log WHERE choreId=?").run(id); return del("chores", id); },
  logs: (from: string, to: string) =>
    sqlite.prepare("SELECT * FROM chore_log WHERE date BETWEEN ? AND ?").all(from, to) as ChoreLog[],
  setLog: (choreId: number, date: string, done: boolean, doneBy: number | null) => {
    if (done) sqlite.prepare("INSERT OR IGNORE INTO chore_log (choreId, date, doneBy) VALUES (?,?,?)").run(choreId, date, doneBy);
    else sqlite.prepare("DELETE FROM chore_log WHERE choreId=? AND date=?").run(choreId, date);
  },
  todos: () => sqlite.prepare("SELECT * FROM todos ORDER BY done, dueOn='' , dueOn, id").all() as Todo[],
  addTodo: (d: any) => insert<Todo>("todos", d, A.todos),
  updateTodo: (id: number, d: any) => update<Todo>("todos", id, d, A.todos),
  getTodo: (id: number) => sqlite.prepare("SELECT * FROM todos WHERE id=?").get(id) as Todo | undefined,
  delTodo: (id: number) => del("todos", id),
  shopping: () => sqlite.prepare("SELECT * FROM shopping ORDER BY done, id").all() as ShopItem[],
  addItem: (d: any) => insert<ShopItem>("shopping", d, A.shopping),
  updateItem: (id: number, d: any) => update<ShopItem>("shopping", id, d, A.shopping),
  delItem: (id: number) => del("shopping", id),
  clearChecked: (list: string) => sqlite.prepare("DELETE FROM shopping WHERE list=? AND done=1").run(list).changes,
  activity: () => sqlite.prepare("SELECT * FROM activity ORDER BY id DESC LIMIT 12").all() as Activity[],
};
