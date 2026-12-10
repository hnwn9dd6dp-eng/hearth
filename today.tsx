import * as React from "react";
import { Link } from "wouter";
import { BellRing, ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Avatar, Section, Tick, Progress, PageHead, Empty, toneClass } from "@/components/bits";
import { useFamily, useChoreLog, useApi, useViewer, todayISO, choreOn, dueLabel, fmtTime, relativeTime, daysBetween } from "@/lib/family";
import { TodoDialog } from "@/components/forms";
import type { Todo } from "@shared/schema";

export default function TodayPage() {
  const { data } = useFamily();
  const today = todayISO();
  const { data: logs = [] } = useChoreLog(today, today);
  const { id: viewerId } = useViewer();
  const setLog = useApi("PUT", "/api/chore-log");
  const patchTodo = useApi<any>("PATCH", (v) => `/api/todos/${v.id}`);
  const [editing, setEditing] = React.useState<Todo | null>(null);
  const { data: rem } = useQuery<{ chores: any[]; todos: any[] }>({ queryKey: [`/api/reminders?today=${today}`], refetchInterval: 15000 });

  if (!data) return <div className="h-64 animate-pulse rounded-lg bg-muted" />;
  const { members, chores, todos, shopping, activity } = data;
  const viewer = members.find((m) => m.id === viewerId);
  const kids = members.filter((m) => m.role === "kid");
  const done = new Set(logs.map((l) => l.choreId));
  const mine = (id: number | null) => members.find((m) => m.id === id);

  const todaysChores = chores.filter((c) => choreOn(c, today));
  const totalDone = todaysChores.filter((c) => done.has(c.id)).length;
  const upcoming = todos.filter((t) => !t.done && t.dueOn && daysBetween(today, t.dueOn) <= 7).sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  const lateCount = upcoming.filter((t) => t.dueOn < today).length;
  const LISTS_SHOWN = ["Groceries", "Costco", "Hardware", "School & Kids"];
  const listCount = (l: string) => shopping.filter((s) => s.list === l && !s.done).length;
  const toBuy = LISTS_SHOWN.reduce((n, l) => n + listCount(l), 0);
  const hr = new Date().getHours();
  const greet = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  const pending = (rem?.chores.length ?? 0) + (rem?.todos.length ?? 0);

  return (
    <>
      <PageHead
        title={`${greet}${viewer ? `, ${viewer.name}` : ""}`}
        sub={`${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} · ${totalDone} of ${todaysChores.length} chores done`}
      />

      {pending > 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-lg border border-[hsl(var(--signal-warn)/0.35)] bg-[hsl(var(--signal-warn)/0.08)] px-4 py-3" data-testid="banner-reminders">
          <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--signal-warn))]" />
          <div className="min-w-0 text-[13.5px]">
            <span className="font-semibold">{pending} reminder{pending === 1 ? "" : "s"} waiting.</span>{" "}
            <span className="text-muted-foreground">
              {[...(rem?.chores ?? []).slice(0, 2).map((r) => `${r.who}: ${r.title}`), ...(rem?.todos ?? []).slice(0, 1).map((r) => `Overdue: ${r.title}`)].join(" · ")}
              {pending > 3 ? ` · +${pending - 3} more` : ""}
            </span>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-5">
          {kids.map((kid) => {
            const mine = todaysChores.filter((c) => c.memberId === kid.id);
            const n = mine.filter((c) => done.has(c.id)).length;
            return (
              <Section
                key={kid.id}
                title={kid.name}
                aside={<span className="num text-[12px] text-muted-foreground">{n}/{mine.length} done</span>}
              >
                <div className="px-4 pt-3"><Progress value={n} max={mine.length} color={kid.color} /></div>
                {mine.length === 0 ? <Empty>Nothing scheduled today.</Empty> : (
                  <ul className="divide-y divide-border/60 px-1 py-1">
                    {mine.map((c) => {
                      const isDone = done.has(c.id);
                      return (
                        <li key={c.id} className="flex min-h-[48px] items-center gap-3 px-3 py-2" data-testid={`today-chore-${c.id}`}>
                          <Tick
                            checked={isDone}
                            color={kid.color}
                            label={`${c.title} for ${kid.name}`}
                            onChange={(v) => setLog.mutate({ choreId: c.id, date: today, done: v, doneBy: viewerId, by: viewer?.name, title: `${kid.name}: ${c.title}` })}
                          />
                          <span className="min-w-0">
                            <span className={isDone ? "text-muted-foreground line-through" : "font-medium"}>{c.title}</span>
                            {(c.helper || c.notes) && !isDone ? <span className="block text-[12px] text-muted-foreground">{c.helper ? "With a parent. " : ""}{c.notes}</span> : null}
                          </span>
                          <span className="ml-auto flex items-center gap-3 text-[12px] text-muted-foreground">
                            {c.timeOfDay && <span className="num">{fmtTime(c.timeOfDay)}</span>}
                            <span className="num">+{c.points}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Section>
            );
          })}
        </div>

        <div className="space-y-5">
          <Section
            title="Home, next 7 days"
            aside={<Link href="/home" className="flex items-center text-[12.5px] text-muted-foreground hover:text-foreground">All <ChevronRight className="h-3.5 w-3.5" /></Link>}
          >
            {upcoming.length === 0 ? <Empty>Nothing due this week.</Empty> : (
              <ul className="divide-y divide-border/60 px-1 py-1">
                {upcoming.slice(0, 6).map((t) => {
                  const d = dueLabel(t.dueOn, false);
                  return (
                    <li key={t.id} className="flex min-h-[48px] items-center gap-3 px-3 py-2">
                      <Tick checked={false} label={`Finish ${t.title}`} onChange={() => patchTodo.mutate({ id: t.id, done: 1, doneOn: today, by: viewer?.name })} />
                      <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(t)}>
                        <div className="truncate font-medium">{t.title}</div>
                        <div className={`text-[12px] ${toneClass[d.tone]}`}>{d.text} · {t.area}</div>
                      </button>
                      <Avatar m={mine(t.memberId)} size={22} />
                    </li>
                  );
                })}
              </ul>
            )}
            {lateCount > 0 && <div className="border-t border-border/60 px-4 py-2 text-[12.5px] font-medium text-[hsl(var(--signal-critical))]">{lateCount} overdue</div>}
          </Section>

          <Section
            title="Shopping"
            aside={<Link href="/shopping" className="flex items-center text-[12.5px] text-muted-foreground hover:text-foreground">Open <ChevronRight className="h-3.5 w-3.5" /></Link>}
          >
            <div className="grid grid-cols-2 gap-px bg-border/60 sm:grid-cols-4">
              {LISTS_SHOWN.map((l) => (
                <Link key={l} href="/shopping" className="bg-card px-4 py-3 hover:bg-muted/50">
                  <div className="num text-[22px] font-semibold leading-none">{listCount(l)}</div>
                  <div className="mt-1 truncate text-[12px] text-muted-foreground">{l}</div>
                </Link>
              ))}
            </div>
            <div className="border-t border-border/60 px-4 py-2 text-[12.5px] text-muted-foreground">{toBuy} items to buy across all lists</div>
          </Section>

          <Section title="Recent activity">
            <ul className="divide-y divide-border/60 px-1 py-1">
              {activity.slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-3 px-3 py-2 text-[13px]">
                  <span><span className="font-semibold">{a.who}</span> {a.text}</span>
                  <span className="shrink-0 text-[11.5px] text-muted-foreground">{relativeTime(a.at)}</span>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
      <TodoDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} todo={editing} />
    </>
  );
}
