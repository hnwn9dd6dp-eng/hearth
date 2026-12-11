import * as React from "react";
import type { Chore, Member, Todo } from "@shared/schema";
import { AREAS, REPEATS, CATEGORIES, TEMPLATES } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DAYS, useApi, useViewer, useFamily, todayISO } from "@/lib/family";
import { cn } from "@/lib/utils";

const NONE = "none";

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-[12px] font-semibold text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function MemberSelect({ value, onChange, members, allowNone, id }: { value: number | null; onChange: (v: number | null) => void; members: Member[]; allowNone?: boolean; id?: string }) {
  return (
    <Select value={value == null ? NONE : String(value)} onValueChange={(v) => onChange(v === NONE ? null : Number(v))}>
      <SelectTrigger id={id} data-testid={id}><SelectValue /></SelectTrigger>
      <SelectContent>
        {allowNone && <SelectItem value={NONE}>Anyone</SelectItem>}
        {members.map((m) => <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

const PRESETS: [string, number[]][] = [["Every day", [0, 1, 2, 3, 4, 5, 6]], ["School days", [0, 1, 2, 3, 4]], ["Weekends", [5, 6]]];

export function ChoreDialog({ open, onOpenChange, chore, defaultMemberId }: { open: boolean; onOpenChange: (o: boolean) => void; chore?: Chore | null; defaultMemberId?: number }) {
  const { data } = useFamily();
  const { name } = useViewerName();
  const kids = data?.members.filter((m) => m.role === "kid") ?? [];
  const [title, setTitle] = React.useState("");
  const [who, setWho] = React.useState<number[]>([]);
  const [category, setCategory] = React.useState<string>("Other");
  const [days, setDays] = React.useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [points, setPoints] = React.useState("1");
  const [time, setTime] = React.useState("");
  const [remind, setRemind] = React.useState(false);
  const [before, setBefore] = React.useState("0");
  const [nudge, setNudge] = React.useState("0");
  const [helper, setHelper] = React.useState(false);
  const [notes, setNotes] = React.useState("");
  const [paused, setPaused] = React.useState(false);
  const [showTpl, setShowTpl] = React.useState(false);
  const add = useApi("POST", "/api/chores");
  const upd = useApi<any>("PATCH", (v) => `/api/chores/${v.id}`);
  const del = useApi<any>("DELETE", (v) => `/api/chores/${v.id}`);

  React.useEffect(() => {
    if (!open) return;
    setTitle(chore?.title ?? "");
    setWho(chore ? [chore.memberId] : defaultMemberId ? [defaultMemberId] : kids[0] ? [kids[0].id] : []);
    setCategory(chore?.category ?? "Other");
    setDays(chore ? chore.days.split(",").filter(Boolean).map(Number) : [0, 1, 2, 3, 4, 5, 6]);
    setPoints(String(chore?.points ?? 1));
    setTime(chore?.timeOfDay ?? "");
    setRemind(!!chore?.remind);
    setBefore(String(chore?.remindBefore ?? 0));
    setNudge(String(chore?.nudge ?? 0));
    setHelper(!!chore?.helper);
    setNotes(chore?.notes ?? "");
    setPaused(!!chore?.paused);
    setShowTpl(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, chore?.id]);

  const applyTemplate = (t: (typeof TEMPLATES)[number]) => {
    setTitle(t.title); setCategory(t.category); setDays(t.days.split(",").map(Number)); setPoints(String(t.points));
    setTime(t.time); setHelper(!!t.helper); setNotes(t.notes ?? ""); setShowTpl(false);
  };
  const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));
  const valid = title.trim() && who.length > 0 && days.length > 0;
  const save = async () => {
    const body = {
      title: title.trim(), days: [...days].sort().join(","), points: Math.max(0, Number(points) || 0), timeOfDay: time,
      remind: remind && time ? 1 : 0, remindBefore: Number(before) || 0, nudge: remind && time ? Number(nudge) || 0 : 0, category, notes: notes.trim(), helper: helper ? 1 : 0, by: name,
    };
    if (chore) await upd.mutateAsync({ id: chore.id, memberId: who[0], paused: paused ? 1 : 0, ...body });
    else for (const memberId of who) await add.mutateAsync({ ...body, memberId });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif">{chore ? "Edit chore" : "New chore"}</DialogTitle>
          <DialogDescription>Set who, when, how many stars, and whether a parent needs to help.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {!chore && (
            <div>
              <button type="button" onClick={() => setShowTpl(!showTpl)} className="text-[12.5px] font-semibold text-[hsl(var(--ring))] hover:underline" data-testid="button-templates">
                {showTpl ? "Hide suggestions" : "Start from a suggestion"}
              </button>
              {showTpl && (
                <div className="mt-2 max-h-48 space-y-2.5 overflow-y-auto rounded-md border border-border p-2.5" data-testid="templates">
                  {CATEGORIES.filter((c) => TEMPLATES.some((t) => t.category === c)).map((c) => (
                    <div key={c}>
                      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{c}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {TEMPLATES.filter((t) => t.category === c).map((t) => (
                          <button key={t.title} type="button" onClick={() => applyTemplate(t)} className="rounded-full border border-border bg-card px-2.5 py-1 text-[12px] hover:border-foreground/40">{t.title}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <Field label="Chore"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Feed the dog" data-testid="input-chore-title" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={chore ? "Who" : "Who (pick one or more)"} className="col-span-2 sm:col-span-1">
              {chore ? (
                <MemberSelect id="select-chore-member" value={who[0] ?? null} onChange={(v) => setWho(v ? [v] : [])} members={kids} />
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {kids.map((k) => {
                    const on = who.includes(k.id);
                    return (
                      <button key={k.id} type="button" aria-pressed={on} data-testid={`who-${k.id}`}
                        onClick={() => setWho(on ? who.filter((x) => x !== k.id) : [...who, k.id])}
                        className={cn("h-9 rounded-md border px-3 text-[13px] font-medium", on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground")}>{k.name}</button>
                    );
                  })}
                </div>
              )}
            </Field>
            <Field label="Category" className="col-span-2 sm:col-span-1">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger data-testid="select-chore-category"><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Days">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {PRESETS.map(([l, d]) => (
                <button key={l} type="button" onClick={() => setDays(d)} aria-pressed={sameDays(days, d)} data-testid={`preset-${l}`}
                  className={cn("h-7 rounded-full border px-2.5 text-[12px]", sameDays(days, d) ? "border-foreground/50 bg-muted font-semibold" : "border-border text-muted-foreground")}>{l}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => {
                const on = days.includes(i);
                return (
                  <button key={d} type="button" aria-pressed={on} onClick={() => setDays(on ? days.filter((x) => x !== i) : [...days, i])}
                    className={cn("h-9 min-w-[2.75rem] rounded-md border px-2 text-[12.5px] font-medium transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}
                    data-testid={`day-${d}`}>{d}</button>
                );
              })}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Stars earned"><Input type="number" min={0} max={20} value={points} onChange={(e) => setPoints(e.target.value)} data-testid="input-chore-points" /></Field>
            <Field label="Time (optional)"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} data-testid="input-chore-time" /></Field>
          </div>
          <div className="space-y-3 rounded-md border border-border px-3 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[13.5px] font-medium">Phone reminder</div>
                <div className="text-[12px] text-muted-foreground">{time ? "Sent to both phones if not checked off." : "Set a time to turn this on."}</div>
              </div>
              <Switch checked={remind && !!time} disabled={!time} onCheckedChange={setRemind} data-testid="switch-chore-remind" />
            </div>
            {remind && time && (
              <Field label="When">
                <Select value={before} onValueChange={setBefore}>
                  <SelectTrigger data-testid="select-chore-before"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">At the set time</SelectItem>
                    <SelectItem value="10">10 minutes before</SelectItem>
                    <SelectItem value="15">15 minutes before</SelectItem>
                    <SelectItem value="30">30 minutes before</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
            {remind && time && (
              <Field label="If still not done">
                <Select value={nudge} onValueChange={setNudge}>
                  <SelectTrigger data-testid="select-chore-nudge"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Do not remind again</SelectItem>
                    <SelectItem value="15">Remind again after 15 minutes</SelectItem>
                    <SelectItem value="30">Remind again after 30 minutes</SelectItem>
                    <SelectItem value="60">Remind again after 1 hour</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
            <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3">
              <div>
                <div className="text-[13.5px] font-medium">Needs a parent's help</div>
                <div className="text-[12px] text-muted-foreground">Shown as a tag and added to the reminder.</div>
              </div>
              <Switch checked={helper} onCheckedChange={setHelper} data-testid="switch-chore-helper" />
            </div>
          </div>
          <Field label="Instructions (optional)"><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Two scoops, fresh water, then wash hands" data-testid="input-chore-notes" /></Field>
          {chore && (
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
              <div>
                <div className="text-[13.5px] font-medium">Pause this chore</div>
                <div className="text-[12px] text-muted-foreground">Hides it from checklists and stops reminders. Nothing is deleted.</div>
              </div>
              <Switch checked={paused} onCheckedChange={setPaused} data-testid="switch-chore-paused" />
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {chore ? (
            <Button variant="ghost" className="text-[hsl(var(--signal-critical))]" onClick={async () => { await del.mutateAsync({ id: chore.id }); onOpenChange(false); }} data-testid="button-chore-delete">Delete</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button disabled={!valid} onClick={save} data-testid="button-chore-save">{chore ? "Save" : who.length > 1 ? `Add for ${who.length} kids` : "Add chore"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function useViewerName() {
  const { data } = useFamily();
  const { id } = useViewer();
  const m = data?.members.find((x) => x.id === id);
  return { id, name: m?.name ?? "Someone" };
}

export function TodoDialog({ open, onOpenChange, todo }: { open: boolean; onOpenChange: (o: boolean) => void; todo?: Todo | null }) {
  const { data } = useFamily();
  const { name } = useViewerName();
  const parents = data?.members ?? [];
  const [title, setTitle] = React.useState("");
  const [area, setArea] = React.useState<string>("Yard");
  const [memberId, setMemberId] = React.useState<number | null>(null);
  const [dueOn, setDueOn] = React.useState("");
  const [repeat, setRepeat] = React.useState("none");
  const [notes, setNotes] = React.useState("");
  const add = useApi("POST", "/api/todos");
  const upd = useApi<any>("PATCH", (v) => `/api/todos/${v.id}`);
  const del = useApi<any>("DELETE", (v) => `/api/todos/${v.id}`);

  React.useEffect(() => {
    if (!open) return;
    setTitle(todo?.title ?? ""); setArea(todo?.area ?? "Yard"); setMemberId(todo?.memberId ?? null);
    setDueOn(todo?.dueOn ?? ""); setRepeat(todo?.repeat ?? "none"); setNotes(todo?.notes ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, todo?.id]);

  const save = async () => {
    const body = { title: title.trim(), area, memberId, dueOn, repeat, notes, by: name };
    todo ? await upd.mutateAsync({ id: todo.id, ...body }) : await add.mutateAsync(body);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif">{todo ? "Edit home to-do" : "New home to-do"}</DialogTitle>
          <DialogDescription>Repeating jobs come back automatically when finished.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="To-do"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Replace porch light bulb" data-testid="input-todo-title" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Area">
              <Select value={area} onValueChange={setArea}>
                <SelectTrigger data-testid="select-todo-area"><SelectValue /></SelectTrigger>
                <SelectContent>{AREAS.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Owner"><MemberSelect id="select-todo-owner" value={memberId} onChange={setMemberId} members={parents.filter((m) => m.role === "parent")} allowNone /></Field>
            <Field label="Due"><Input type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} data-testid="input-todo-due" /></Field>
            <Field label="Repeats">
              <Select value={repeat} onValueChange={setRepeat}>
                <SelectTrigger data-testid="select-todo-repeat"><SelectValue /></SelectTrigger>
                <SelectContent>{REPEATS.map((r) => <SelectItem key={r} value={r} className="capitalize">{r === "none" ? "Does not repeat" : r}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Notes"><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Where the supplies are, who to call" data-testid="input-todo-notes" /></Field>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {todo ? <Button variant="ghost" className="text-[hsl(var(--signal-critical))]" onClick={async () => { await del.mutateAsync({ id: todo.id }); onOpenChange(false); }} data-testid="button-todo-delete">Delete</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button disabled={!title.trim()} onClick={save} data-testid="button-todo-save">{todo ? "Save" : "Add to-do"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export { todayISO };
