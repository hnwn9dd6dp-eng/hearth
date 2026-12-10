import type { Express, Request, Response } from "express";
import type { Server } from "node:http";
import { store } from "./storage";
import { push } from "./notify";

const ok = (v: unknown) => v !== undefined && v !== null;
const str = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const who = (req: Request) => (typeof req.body?.by === "string" ? req.body.by : typeof req.query.by === "string" ? req.query.by : "Someone");

function nextDue(due: string, repeat: string): string {
  const d = new Date((due || new Date().toISOString().slice(0, 10)) + "T12:00:00");
  const add = { weekly: [0, 7], monthly: [1, 0], quarterly: [3, 0], yearly: [12, 0] }[repeat] ?? [0, 0];
  d.setMonth(d.getMonth() + add[0]); d.setDate(d.getDate() + add[1]);
  return d.toISOString().slice(0, 10);
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  const bad = (res: Response, m: string) => res.status(400).json({ message: m });

  app.get("/api/bootstrap", (_req, res) => {
    res.json({ members: store.members(), chores: store.chores(), todos: store.todos(), shopping: store.shopping(), activity: store.activity() });
  });
  app.get("/api/members", (_q, res) => res.json(store.members()));
  app.get("/api/chores", (_q, res) => res.json(store.chores()));
  app.get("/api/todos", (_q, res) => res.json(store.todos()));
  app.get("/api/shopping", (_q, res) => res.json(store.shopping()));
  app.get("/api/activity", (_q, res) => res.json(store.activity()));
  app.get("/api/chore-log", (req, res) => {
    const from = String(req.query.from || ""), to = String(req.query.to || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return bad(res, "from and to required");
    res.json(store.logs(from, to));
  });

  app.post("/api/members", (req, res) => {
    if (!str(req.body.name)) return bad(res, "Name required");
    const m = store.addMember({ name: req.body.name.trim(), role: req.body.role === "parent" ? "parent" : "kid", color: req.body.color || "#2f6f5e" });
    store.log(who(req), `added ${m.name} to the family`);
    res.status(201).json(m);
  });
  app.patch("/api/members/:id", (req, res) => {
    const m = store.updateMember(Number(req.params.id), req.body);
    m ? res.json(m) : res.status(404).json({ message: "Not found" });
  });
  app.delete("/api/members/:id", (req, res) => { store.delMember(Number(req.params.id)); res.json({ ok: true }); });

  app.post("/api/chores", (req, res) => {
    const b = req.body;
    if (!str(b.title) || !ok(b.memberId)) return bad(res, "Title and person required");
    const c = store.addChore({ title: b.title.trim(), memberId: b.memberId, days: b.days ?? "0,1,2,3,4,5,6", points: b.points ?? 1, timeOfDay: b.timeOfDay ?? "", remind: b.remind ? 1 : 0, category: b.category ?? "Other", notes: b.notes ?? "", helper: b.helper ? 1 : 0, paused: 0, remindBefore: b.remindBefore ?? 0, nudge: b.nudge ?? 0 });
    store.log(who(req), `added chore "${c.title}"`);
    res.status(201).json(c);
  });
  app.patch("/api/chores/:id", (req, res) => {
    const c = store.updateChore(Number(req.params.id), req.body);
    c ? res.json(c) : res.status(404).json({ message: "Not found" });
  });
  app.delete("/api/chores/:id", (req, res) => { store.delChore(Number(req.params.id)); res.json({ ok: true }); });
  app.put("/api/chore-log", (req, res) => {
    const { choreId, date, done, doneBy, by, title } = req.body as any;
    if (!ok(choreId) || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return bad(res, "choreId and date required");
    store.setLog(Number(choreId), date, !!done, doneBy ?? null);
    if (done && title) store.log(by || "Someone", `checked off "${title}"`);
    res.json({ ok: true });
  });

  app.post("/api/todos", (req, res) => {
    const b = req.body;
    if (!str(b.title)) return bad(res, "Title required");
    const t = store.addTodo({ title: b.title.trim(), area: b.area || "Admin", memberId: b.memberId ?? null, dueOn: b.dueOn || "", repeat: b.repeat || "none", notes: b.notes || "" });
    store.log(who(req), `added home to-do "${t.title}"`);
    res.status(201).json(t);
  });
  app.patch("/api/todos/:id", (req, res) => {
    const id = Number(req.params.id);
    const prev = store.getTodo(id);
    if (!prev) return res.status(404).json({ message: "Not found" });
    const b = { ...req.body }; delete b.by;
    let t = store.updateTodo(id, b)!;
    if (b.done === 1 && prev.done === 0) {
      if (!b.doneOn) store.updateTodo(id, { doneOn: new Date().toISOString().slice(0, 10) });
      store.log(who(req), `finished "${prev.title}"`);
      if (prev.repeat !== "none") {
        store.addTodo({ ...prev, id: undefined, done: 0, doneOn: "", dueOn: nextDue(prev.dueOn, prev.repeat) });
      }
      t = store.getTodo(id)!;
    }
    res.json(t);
  });
  app.delete("/api/todos/:id", (req, res) => { store.delTodo(Number(req.params.id)); res.json({ ok: true }); });

  app.post("/api/shopping", (req, res) => {
    const b = req.body;
    if (!str(b.name) || !str(b.list)) return bad(res, "Item and list required");
    const i = store.addItem({ list: b.list, name: b.name.trim(), qty: b.qty || "", addedBy: b.addedBy ?? null });
    res.status(201).json(i);
  });
  app.patch("/api/shopping/:id", (req, res) => {
    const i = store.updateItem(Number(req.params.id), req.body);
    i ? res.json(i) : res.status(404).json({ message: "Not found" });
  });
  app.delete("/api/shopping/:id", (req, res) => { store.delItem(Number(req.params.id)); res.json({ ok: true }); });
  app.post("/api/shopping/clear", (req, res) => {
    if (!str(req.body.list)) return bad(res, "list required");
    const n = store.clearChecked(req.body.list);
    store.log(who(req), `cleared ${n} checked item${n === 1 ? "" : "s"} from ${req.body.list}`);
    res.json({ cleared: n });
  });

  // Reminder digest: what needs attention right now. Used by the in-app reminders panel.
  app.get("/api/reminders", (req, res) => {
    const today = String(req.query.today || new Date().toISOString().slice(0, 10));
    const dow = (new Date(today + "T12:00:00").getDay() + 6) % 7;
    const done = new Set(store.logs(today, today).map((l) => l.choreId));
    const members = new Map(store.members().map((m) => [m.id, m.name]));
    const chores = store.chores()
      .filter((c) => c.remind && !c.paused && c.days.split(",").includes(String(dow)) && !done.has(c.id))
      .map((c) => ({ kind: "chore", id: c.id, title: c.title, who: members.get(c.memberId) ?? "", at: c.timeOfDay }));
    const todos = store.todos()
      .filter((t) => !t.done && t.dueOn && t.dueOn <= today)
      .map((t) => ({ kind: "todo", id: t.id, title: t.title, who: t.memberId ? members.get(t.memberId) ?? "" : "", at: t.dueOn }));
    res.json({ today, chores, todos });
  });

  app.get("/api/reminder-list", (_q, res) => res.json(store.reminders()));
  app.post("/api/reminder-list", (req, res) => {
    const b = req.body as any;
    if (!str(b.title) || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) return bad(res, "Title and date required");
    res.status(201).json(store.addReminder({ title: b.title.trim(), message: b.message || "", date: b.date, time: b.time || "08:00", repeat: b.repeat || "none", days: b.days || "", priority: Math.min(5, Math.max(1, Number(b.priority) || 3)), active: 1 }));
  });
  app.patch("/api/reminder-list/:id", (req, res) => {
    const r = store.updateReminder(Number(req.params.id), req.body);
    r ? res.json(r) : res.status(404).json({ message: "Not found" });
  });
  app.delete("/api/reminder-list/:id", (req, res) => { store.delReminder(Number(req.params.id)); res.json({ ok: true }); });
  app.get("/api/events", (_q, res) => res.json(store.events()));
  app.post("/api/events", (req, res) => {
    const b = req.body as any;
    if (!str(b.title) || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) return bad(res, "Title and date required");
    const e = store.addEvent({ title: b.title.trim(), date: b.date, endDate: b.endDate || "", time: b.time || "", category: b.category || "Family", memberIds: b.memberIds || "", notes: b.notes || "", location: b.location || "", repeat: b.repeat || "none", notify: b.notify || "" });
    store.log(who(req), `added "${e.title}" to the calendar`);
    res.status(201).json(e);
  });
  app.patch("/api/events/:id", (req, res) => {
    const e = store.updateEvent(Number(req.params.id), req.body);
    e ? res.json(e) : res.status(404).json({ message: "Not found" });
  });
  app.delete("/api/events/:id", (req, res) => { store.delEvent(Number(req.params.id)); res.json({ ok: true }); });
  app.get("/api/goals", (_q, res) => res.json(store.goals()));
  app.put("/api/goals/:memberId", (req, res) => {
    const stars = Math.max(0, Math.min(500, Number(req.body.stars) || 0));
    store.setGoal(Number(req.params.memberId), stars, String(req.body.reward ?? "").slice(0, 80));
    res.json(store.goals());
  });
  app.get("/api/notify", (_q, res) => res.json(store.notifySettings()));
  app.patch("/api/notify", (req, res) => {
    const b = req.body as any;
    if (typeof b.enabled === "boolean") store.setSetting("notifyEnabled", b.enabled ? "1" : "0");
    for (const k of ["lookahead", "prefChores", "prefHeadsUp", "prefDigest", "prefCustom", "quietOn"]) if (typeof b[k] === "boolean") store.setSetting(k, b[k] ? "1" : "0");
    for (const k of ["lookaheadTime", "quietStart", "quietEnd"]) if (typeof b[k] === "string" && /^\d{2}:\d{2}$/.test(b[k])) store.setSetting(k, b[k]);
    if (typeof b.lookaheadDay === "number" && b.lookaheadDay >= 0 && b.lookaheadDay <= 6) store.setSetting("lookaheadDay", String(b.lookaheadDay));
    if (typeof b.tz === "string" && b.tz) {
      try { new Intl.DateTimeFormat("en-US", { timeZone: b.tz }); store.setSetting("tz", b.tz); } catch { return bad(res, "Unknown time zone"); }
    }
    if (typeof b.digestTime === "string" && /^\d{2}:\d{2}$/.test(b.digestTime)) store.setSetting("digestTime", b.digestTime);
    res.json(store.notifySettings());
  });
  app.post("/api/notify/test", async (req, res) => {
    try {
      await push("Hearth test", `Sent by ${who(req)}. If you can read this, reminders will reach this phone.`, 3, "bell");
      res.json({ ok: true });
    } catch (e: any) { res.status(502).json({ message: "Could not reach the notification service" }); }
  });

  return httpServer;
}
