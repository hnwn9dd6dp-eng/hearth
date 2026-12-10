import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EVENT_CATEGORIES, HEADS_UP, type EventItem } from "@shared/events";
import { useApi, useFamily } from "@/lib/family";
import { useViewerName } from "@/components/forms";
import { cn } from "@/lib/utils";

const REPEATS = [["none", "Does not repeat"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["yearly", "Yearly"]];

export function EventDialog({ open, onOpenChange, event, defaultDate }: { open: boolean; onOpenChange: (o: boolean) => void; event?: EventItem | null; defaultDate?: string }) {
  const { data } = useFamily();
  const { name } = useViewerName();
  const [title, setTitle] = React.useState("");
  const [date, setDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [time, setTime] = React.useState("");
  const [category, setCategory] = React.useState("Family");
  const [who, setWho] = React.useState<number[]>([]);
  const [location, setLocation] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [repeat, setRepeat] = React.useState("none");
  const [notify, setNotify] = React.useState<number[]>([]);
  const add = useApi("POST", "/api/events");
  const upd = useApi<any>("PATCH", (v) => `/api/events/${v.id}`);
  const del = useApi<any>("DELETE", (v) => `/api/events/${v.id}`);

  React.useEffect(() => {
    if (!open) return;
    setTitle(event?.title ?? ""); setDate(event?.date ?? defaultDate ?? ""); setEndDate(event?.endDate ?? "");
    setTime(event?.time ?? ""); setCategory(event?.category ?? "Family");
    setWho(event?.memberIds ? event.memberIds.split(",").filter(Boolean).map(Number) : []);
    setLocation(event?.location ?? ""); setNotes(event?.notes ?? ""); setRepeat(event?.repeat ?? "none");
    setNotify(event ? event.notify.split(",").filter(Boolean).map(Number) : [1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id, defaultDate]);

  const save = async () => {
    const body = {
      title: title.trim(), date, endDate: endDate && endDate > date ? endDate : "", time, category,
      memberIds: who.join(","), location: location.trim(), notes: notes.trim(), repeat, notify: [...notify].sort((a, b) => a - b).join(","), by: name,
    };
    event ? await upd.mutateAsync({ id: event.id, ...body }) : await add.mutateAsync(body);
    onOpenChange(false);
  };
  const L = ({ t, children, className }: { t: string; children: React.ReactNode; className?: string }) => (
    <div className={cn("space-y-1.5", className)}><Label className="text-[12px] font-semibold text-muted-foreground">{t}</Label>{children}</div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif">{event ? "Edit event" : "New event"}</DialogTitle>
          <DialogDescription>Add it once and choose how far ahead you both want a heads-up.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <L t="Event"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dentist, soccer sign-up, grandparents visit" data-testid="input-event-title" /></L>
          <div className="grid grid-cols-2 gap-3">
            <L t="Starts"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-event-date" /></L>
            <L t="Ends (optional)"><Input type="date" min={date} value={endDate} onChange={(e) => setEndDate(e.target.value)} data-testid="input-event-end" /></L>
            <L t="Time (blank = all day)"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} data-testid="input-event-time" /></L>
            <L t="Category">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger data-testid="select-event-category"><SelectValue /></SelectTrigger>
                <SelectContent>{EVENT_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </L>
          </div>
          <L t="Who is it for? (none selected = everyone)">
            <div className="flex flex-wrap gap-1.5">
              {(data?.members ?? []).map((m) => {
                const on = who.includes(m.id);
                return (
                  <button key={m.id} type="button" aria-pressed={on} onClick={() => setWho(on ? who.filter((x) => x !== m.id) : [...who, m.id])} data-testid={`event-who-${m.id}`}
                    className={cn("h-8 rounded-full border px-3 text-[12.5px] font-medium", on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground")}>{m.name}</button>
                );
              })}
            </div>
          </L>
          <div className="grid grid-cols-2 gap-3">
            <L t="Location (optional)"><Input value={location} onChange={(e) => setLocation(e.target.value)} data-testid="input-event-location" /></L>
            <L t="Repeats">
              <Select value={repeat} onValueChange={setRepeat}>
                <SelectTrigger data-testid="select-event-repeat"><SelectValue /></SelectTrigger>
                <SelectContent>{REPEATS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </L>
          </div>
          <L t="Send a heads-up before (pick any)">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Heads-up timing">
              {HEADS_UP.map((h) => {
                const on = notify.includes(h.days);
                return (
                  <button key={h.days} type="button" aria-pressed={on} onClick={() => setNotify(on ? notify.filter((x) => x !== h.days) : [...notify, h.days])} data-testid={`headsup-${h.days}`}
                    className={cn("h-8 rounded-full border px-3 text-[12.5px] font-medium", on ? "border-[hsl(var(--ring))] bg-[hsl(var(--ring)/0.12)] text-foreground" : "border-border bg-card text-muted-foreground")}>{h.label}</button>
                );
              })}
            </div>
            <p className="text-[12px] text-muted-foreground">Heads-ups go to both phones with the morning notice.</p>
          </L>
          <L t="Notes (optional)"><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="input-event-notes" /></L>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {event ? <Button variant="ghost" className="text-[hsl(var(--signal-critical))]" onClick={async () => { await del.mutateAsync({ id: event.id }); onOpenChange(false); }} data-testid="button-event-delete">Delete</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button disabled={!title.trim() || !date} onClick={save} data-testid="button-event-save">{event ? "Save" : "Add event"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
