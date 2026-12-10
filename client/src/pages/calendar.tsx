import * as React from "react";
import { ChevronLeft, ChevronRight, Plus, MapPin } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Section, PageHead, Empty } from "@/components/bits";
import { EventDialog } from "@/components/event-dialog";
import { EVENT_COLORS, occurrences, addDays, type EventItem } from "@shared/events";
import { useFamily, todayISO, fmtTime, parseISO, DAYS } from "@/lib/family";
import { cn } from "@/lib/utils";

type Item = { key: string; date: string; title: string; time: string; color: string; kind: "event" | "todo"; event?: EventItem; sub?: string };

export default function CalendarPage() {
  const { data } = useFamily();
  const { data: events = [] } = useQuery<EventItem[]>({ queryKey: ["/api/events"], refetchInterval: 15000 });
  const today = todayISO();
  const [cursor, setCursor] = React.useState(today.slice(0, 7));
  const [selected, setSelected] = React.useState(today);
  const [showTodos, setShowTodos] = React.useState(true);
  const [dlg, setDlg] = React.useState<{ event?: EventItem | null; date?: string } | null>(null);

  const [yy, mm] = cursor.split("-").map(Number);
  const first = `${cursor}-01`;
  const gridStart = addDays(first, -((parseISO(first).getDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const gridEnd = cells[41];
  const monthLabel = new Date(yy, mm - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const shift = (n: number) => { const d = new Date(yy, mm - 1 + n, 1); setCursor(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`); };

  const members = data?.members ?? [];
  const items = React.useMemo(() => {
    const out: Item[] = [];
    for (const e of events) {
      const span = e.endDate && e.endDate > e.date ? Math.round((parseISO(e.endDate).getTime() - parseISO(e.date).getTime()) / 86400000) : 0;
      for (const s of occurrences(e, cells[0], gridEnd)) {
        for (let k = 0; k <= span; k++) {
          const day = addDays(s, k);
          if (day >= cells[0] && day <= gridEnd) out.push({ key: `e${e.id}-${s}-${k}`, date: day, title: e.title, time: k === 0 ? e.time : "", color: EVENT_COLORS[e.category] ?? "#6b6657", kind: "event", event: e });
        }
      }
    }
    if (showTodos && data) for (const t of data.todos) if (!t.done && t.dueOn && t.dueOn >= cells[0] && t.dueOn <= gridEnd) out.push({ key: `t${t.id}`, date: t.dueOn, title: t.title, time: "", color: "#6b6657", kind: "todo", sub: t.area });
    return out.sort((a, b) => (a.time || "00:00").localeCompare(b.time || "00:00"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, data, cursor, showTodos]);
  const byDay = (d: string) => items.filter((i) => i.date === d);
  const whoLabel = (e?: EventItem) => {
    if (!e || !e.memberIds) return "Everyone";
    return e.memberIds.split(",").map((id) => members.find((m) => m.id === Number(id))?.name).filter(Boolean).join(", ");
  };
  const upcoming = React.useMemo(() => {
    const out: (Item & { when: string })[] = [];
    for (const e of events) for (const s of occurrences(e, today, addDays(today, 60))) out.push({ key: `u${e.id}-${s}`, date: s, when: s, title: e.title, time: e.time, color: EVENT_COLORS[e.category] ?? "#6b6657", kind: "event", event: e });
    return out.sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || "")).slice(0, 8);
  }, [events, today]);

  const selItems = byDay(selected);
  const selLabel = parseISO(selected).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <>
      <PageHead
        title="Calendar"
        sub="Appointments, school dates, trips and birthdays, with heads-up notices to both phones."
        action={<Button onClick={() => setDlg({ event: null, date: selected })} data-testid="button-add-event"><Plus className="mr-1.5 h-4 w-4" />New event</Button>}
      />
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <h2 className="font-serif text-[19px] font-bold" data-testid="text-month">{monthLabel}</h2>
            <div className="ml-auto flex items-center gap-1">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => shift(-1)} aria-label="Previous month" data-testid="button-prev"><ChevronLeft className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" className="h-8" onClick={() => { setCursor(today.slice(0, 7)); setSelected(today); }} data-testid="button-today">Today</Button>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => shift(1)} aria-label="Next month" data-testid="button-next"><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
          <div className="overflow-hidden rounded-lg border border-card-border bg-card">
            <div className="grid grid-cols-7 border-b border-card-border bg-muted/40">
              {DAYS.map((d) => <div key={d} className="px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{d}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {cells.map((d, i) => {
                const inMonth = d.slice(0, 7) === cursor;
                const day = byDay(d);
                const isSel = d === selected;
                return (
                  <button key={d} onClick={() => setSelected(d)} onDoubleClick={() => setDlg({ event: null, date: d })} data-testid={`day-${d}`} aria-label={`${d}, ${day.length} items`} aria-pressed={isSel}
                    className={cn("flex min-h-[64px] flex-col items-stretch gap-0.5 border-b border-r border-border/60 p-1 text-left transition-colors hover:bg-muted/40 md:min-h-[96px] md:p-1.5", (i + 1) % 7 === 0 && "border-r-0", i >= 35 && "border-b-0", !inMonth && "bg-muted/30 text-muted-foreground/60", isSel && "bg-[hsl(var(--ring)/0.08)] ring-2 ring-inset ring-[hsl(var(--ring))]")}>
                    <span className={cn("num flex h-6 w-6 items-center justify-center self-start rounded-full text-[12px]", d === today && "bg-[hsl(var(--ring))] font-semibold text-white")}>{Number(d.slice(8))}</span>
                    <span className="hidden flex-col gap-0.5 md:flex">
                      {day.slice(0, 3).map((it) => (
                        <span key={it.key} className="truncate rounded px-1 py-0.5 text-[11px] leading-tight text-white" style={{ background: it.kind === "todo" ? "transparent" : it.color, color: it.kind === "todo" ? "hsl(var(--muted-foreground))" : undefined, border: it.kind === "todo" ? `1px dashed hsl(var(--border))` : undefined }}>
                          {it.time ? `${fmtTime(it.time).replace(":00", "").replace(" ", "").toLowerCase()} ` : ""}{it.title}
                        </span>
                      ))}
                      {day.length > 3 && <span className="px-1 text-[11px] text-muted-foreground">+{day.length - 3} more</span>}
                    </span>
                    <span className="flex flex-wrap gap-0.5 md:hidden">
                      {day.slice(0, 4).map((it) => <span key={it.key} className="h-1.5 w-1.5 rounded-full" style={{ background: it.color }} />)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
            {Object.entries(EVENT_COLORS).filter(([k]) => k !== "Other").map(([k, c]) => <span key={k} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: c }} />{k}</span>)}
            <label className="ml-auto flex cursor-pointer items-center gap-1.5"><input type="checkbox" checked={showTodos} onChange={(e) => setShowTodos(e.target.checked)} data-testid="check-show-todos" />Show home to-do due dates</label>
          </div>
        </div>

        <div className="space-y-5">
          <Section title={selLabel} aside={<Button size="sm" variant="outline" className="h-7" onClick={() => setDlg({ event: null, date: selected })} data-testid="button-add-on-day"><Plus className="mr-1 h-3.5 w-3.5" />Add</Button>}>
            {selItems.length === 0 ? <Empty>Nothing planned. Add an event for this day.</Empty> : (
              <ul className="divide-y divide-border/60 px-1 py-1" data-testid="list-selected">
                {selItems.map((it) => (
                  <li key={it.key}>
                    <button className="flex w-full items-start gap-3 px-3 py-2.5 text-left hover:bg-muted/40" disabled={it.kind === "todo"} onClick={() => it.event && setDlg({ event: it.event })} data-testid={`item-${it.key}`}>
                      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: it.color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{it.title}</span>
                        <span className="block text-[12px] text-muted-foreground">
                          {it.kind === "todo" ? `Home to-do due · ${it.sub}` : `${it.time ? fmtTime(it.time) : "All day"} · ${whoLabel(it.event)}`}
                        </span>
                        {it.event?.location && <span className="mt-0.5 flex items-center gap-1 text-[12px] text-muted-foreground"><MapPin className="h-3 w-3" />{it.event.location}</span>}
                        {it.event?.notify && <span className="block text-[11.5px] text-muted-foreground">Heads-up: {it.event.notify.split(",").map((n) => (Number(n) === 1 ? "1 day" : Number(n) === 7 ? "1 week" : Number(n) === 14 ? "2 weeks" : Number(n) === 30 ? "1 month" : `${n} days`)).join(", ")} before</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Coming up, next 60 days">
            {upcoming.length === 0 ? <Empty>No events yet.</Empty> : (
              <ul className="divide-y divide-border/60 px-1 py-1" data-testid="list-upcoming">
                {upcoming.map((it) => (
                  <li key={it.key}>
                    <button className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/40" onClick={() => { setSelected(it.date); setCursor(it.date.slice(0, 7)); }}>
                      <span className="num w-[52px] shrink-0 text-[12px] text-muted-foreground">{parseISO(it.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: it.color }} />
                      <span className="min-w-0 flex-1 truncate text-[13.5px]">{it.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>
      <EventDialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} event={dlg?.event} defaultDate={dlg?.date} />
    </>
  );
}
