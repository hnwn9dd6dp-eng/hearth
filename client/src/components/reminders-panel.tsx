import * as React from "react";
import { Plus, BellRing } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Section, Empty } from "@/components/bits";
import { REMINDER_REPEATS, type Reminder } from "@shared/schema";
import { useApi, useViewer, useFamily, todayISO, fmtTime, DAYS, fmtDate } from "@/lib/family";
import { cn } from "@/lib/utils";

const ZONES = [["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"], ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"]];
export type Prefs = Record<string, any>;

function ReminderDialog({ open, onOpenChange, item }: { open: boolean; onOpenChange: (o: boolean) => void; item: Reminder | null }) {
  const [f, setF] = React.useState({ title: "", message: "", date: "", time: "09:00", repeat: "none", days: [] as number[], priority: "3", active: true });
  const add = useApi("POST", "/api/reminder-list");
  const upd = useApi<any>("PATCH", (v) => `/api/reminder-list/${v.id}`);
  const del = useApi<any>("DELETE", (v) => `/api/reminder-list/${v.id}`);
  React.useEffect(() => {
    if (!open) return;
    setF({ title: item?.title ?? "", message: item?.message ?? "", date: item?.date ?? todayISO(), time: item?.time ?? "09:00", repeat: item?.repeat ?? "none",
      days: item?.days ? item.days.split(",").filter(Boolean).map(Number) : [], priority: String(item?.priority ?? 3), active: item ? !!item.active : true });
  }, [open, item?.id]);
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    const body = { title: f.title.trim(), message: f.message.trim(), date: f.date, time: f.time, repeat: f.repeat, days: f.days.sort().join(","), priority: Number(f.priority), active: f.active ? 1 : 0 };
    item ? await upd.mutateAsync({ id: item.id, ...body }) : await add.mutateAsync(body);
    onOpenChange(false);
  };
  const F = ({ t, children }: { t: string; children: React.ReactNode }) => <div className="space-y-1.5"><Label className="text-[12px] font-semibold text-muted-foreground">{t}</Label>{children}</div>;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif">{item ? "Edit reminder" : "New reminder"}</DialogTitle>
          <DialogDescription>Sent to both phones at the time you pick.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <F t="Reminder"><Input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Pay the water bill, send picture day form" data-testid="input-rem-title" /></F>
          <F t="Extra message (optional)"><Textarea rows={2} value={f.message} onChange={(e) => set("message", e.target.value)} data-testid="input-rem-message" /></F>
          <div className="grid grid-cols-2 gap-3">
            <F t={f.repeat === "none" ? "Date" : "Starting"}><Input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} data-testid="input-rem-date" /></F>
            <F t="Time"><Input type="time" value={f.time} onChange={(e) => set("time", e.target.value)} data-testid="input-rem-time" /></F>
            <F t="Repeats">
              <Select value={f.repeat} onValueChange={(v) => set("repeat", v)}>
                <SelectTrigger data-testid="select-rem-repeat"><SelectValue /></SelectTrigger>
                <SelectContent>{REMINDER_REPEATS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </F>
            <F t="Urgency">
              <Select value={f.priority} onValueChange={(v) => set("priority", v)}>
                <SelectTrigger data-testid="select-rem-priority"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Quiet</SelectItem><SelectItem value="2">Low</SelectItem><SelectItem value="3">Normal</SelectItem><SelectItem value="4">High</SelectItem><SelectItem value="5">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </F>
          </div>
          {f.repeat === "weekly" && (
            <F t="On these days">
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d, i) => {
                  const on = f.days.includes(i);
                  return <button key={d} type="button" aria-pressed={on} onClick={() => set("days", on ? f.days.filter((x) => x !== i) : [...f.days, i])} data-testid={`rem-day-${i}`}
                    className={cn("h-8 min-w-[44px] rounded-full border px-3 text-[12.5px] font-medium", on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground")}>{d}</button>;
                })}
              </div>
            </F>
          )}
          <div className="flex items-center justify-between border-t border-border/60 pt-3">
            <span className="text-[13.5px] font-medium">Active</span>
            <Switch checked={f.active} onCheckedChange={(v) => set("active", v)} aria-label="Active" data-testid="switch-rem-active" />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {item ? <Button variant="ghost" className="text-[hsl(var(--signal-critical))]" onClick={async () => { await del.mutateAsync({ id: item.id }); onOpenChange(false); }} data-testid="button-rem-delete">Delete</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button disabled={!f.title.trim() || !f.date || (f.repeat === "weekly" && f.days.length === 0)} onClick={save} data-testid="button-rem-save">Save</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const repeatLabel = (r: Reminder) => {
  if (r.repeat === "none") return `Once, ${fmtDate(r.date)}`;
  if (r.repeat === "weekly") return `Every ${r.days.split(",").filter(Boolean).map((d) => DAYS[Number(d)]).join(", ")}`;
  return REMINDER_REPEATS.find(([v]) => v === r.repeat)?.[1] ?? r.repeat;
};

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0"><div className="text-[13.5px] font-medium">{label}</div>{hint && <div className="text-[12px] text-muted-foreground">{hint}</div>}</div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function RemindersPanel() {
  const { data: list = [] } = useQuery<Reminder[]>({ queryKey: ["/api/reminder-list"], refetchInterval: 15000 });
  const { data: cfg } = useQuery<Prefs>({ queryKey: ["/api/notify"], refetchInterval: 15000 });
  const patch = useApi<Prefs>("PATCH", "/api/notify");
  const upd = useApi<any>("PATCH", (v) => `/api/reminder-list/${v.id}`);
  const [dlg, setDlg] = React.useState<{ item: Reminder | null } | null>(null);
  const P = (k: string, v: any) => patch.mutate({ [k]: v });
  const sel = "h-9 rounded-md border border-input bg-background px-2 text-[13px]";
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Section title="Your reminders" aside={<Button size="sm" className="h-8" onClick={() => setDlg({ item: null })} data-testid="button-add-reminder"><Plus className="mr-1 h-4 w-4" />New</Button>}>
        {list.length === 0 ? <Empty>No custom reminders yet. Add things like bills, forms, or a monthly filter change.</Empty> : (
          <ul className="divide-y divide-border/60 px-1 py-1" data-testid="list-custom-reminders">
            {list.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2.5" data-testid={`reminder-${r.id}`}>
                <button className="min-w-0 flex-1 text-left" onClick={() => setDlg({ item: r })}>
                  <span className={cn("block truncate font-medium", !r.active && "text-muted-foreground line-through")}>{r.title}</span>
                  <span className="block text-[12px] text-muted-foreground">{repeatLabel(r)} · {fmtTime(r.time)}{r.priority >= 4 ? " · High priority" : ""}</span>
                </button>
                <Switch checked={!!r.active} onCheckedChange={(v) => upd.mutate({ id: r.id, active: v ? 1 : 0 })} aria-label={`${r.title} active`} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {cfg && (
        <Section title="What gets sent" aside={<BellRing className="h-4 w-4 text-muted-foreground" />}>
          <div className="divide-y divide-border/60">
            <Row label="Chore reminders" hint="Set per chore, on its edit screen"><Switch checked={!!cfg.prefChores} onCheckedChange={(v) => P("prefChores", v)} aria-label="Chore reminders" data-testid="switch-pref-chores" /></Row>
            <Row label="Custom reminders" hint="Your own list of reminders"><Switch checked={!!cfg.prefCustom} onCheckedChange={(v) => P("prefCustom", v)} aria-label="Custom reminders" data-testid="switch-pref-custom" /></Row>
            <Row label="Calendar heads-ups" hint="Ahead of events, as chosen per event"><Switch checked={!!cfg.prefHeadsUp} onCheckedChange={(v) => P("prefHeadsUp", v)} aria-label="Calendar heads-ups" data-testid="switch-pref-headsup" /></Row>
            <Row label="Morning home to-do list" hint="Due and overdue items"><Switch checked={!!cfg.prefDigest} onCheckedChange={(v) => P("prefDigest", v)} aria-label="Morning list" data-testid="switch-pref-digest" /></Row>
            <Row label="Morning notice time" hint="Heads-ups and the to-do list go out then"><Input type="time" value={cfg.digestTime} onChange={(e) => P("digestTime", e.target.value)} className="h-9 w-[132px] px-2" data-testid="input-digest" /></Row>
            <Row label="Weekly look-ahead" hint="A summary of the coming week">
              <Switch checked={!!cfg.lookahead} onCheckedChange={(v) => P("lookahead", v)} aria-label="Weekly look-ahead" data-testid="switch-lookahead" />
            </Row>
            {!!cfg.lookahead && (
              <Row label="Send it on">
                <div className="flex gap-2">
                  <select value={cfg.lookaheadDay} onChange={(e) => P("lookaheadDay", Number(e.target.value))} className={sel} aria-label="Look-ahead day" data-testid="select-lookahead-day">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
                  <Input type="time" value={cfg.lookaheadTime} onChange={(e) => P("lookaheadTime", e.target.value)} className="h-9 w-[132px] px-2" aria-label="Look-ahead time" data-testid="input-lookahead-time" />
                </div>
              </Row>
            )}
            <Row label="Quiet hours" hint="Held until the end, never lost"><Switch checked={!!cfg.quietOn} onCheckedChange={(v) => P("quietOn", v)} aria-label="Quiet hours" data-testid="switch-quiet" /></Row>
            {!!cfg.quietOn && (
              <Row label="From and until">
                <div className="flex items-center gap-2">
                  <Input type="time" value={cfg.quietStart} onChange={(e) => P("quietStart", e.target.value)} className="h-9 w-[132px] px-2" aria-label="Quiet start" data-testid="input-quiet-start" />
                  <Input type="time" value={cfg.quietEnd} onChange={(e) => P("quietEnd", e.target.value)} className="h-9 w-[132px] px-2" aria-label="Quiet end" data-testid="input-quiet-end" />
                </div>
              </Row>
            )}
            <Row label="Time zone"><select value={cfg.tz} onChange={(e) => P("tz", e.target.value)} className={sel} aria-label="Time zone" data-testid="select-tz">{ZONES.map(([z, l]) => <option key={z} value={z}>{l}</option>)}</select></Row>
          </div>
        </Section>
      )}
      <ReminderDialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} item={dlg?.item ?? null} />
    </div>
  );
}
