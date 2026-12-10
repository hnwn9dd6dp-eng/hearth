import * as React from "react";
import { Plus, Star, Pencil, HandHelping } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { CATEGORIES, type Goal } from "@shared/schema";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, Section, Tick, PageHead, Progress, Empty } from "@/components/bits";
import { ChoreDialog } from "@/components/forms";
import { useFamily, useChoreLog, useApi, useViewer, weekDates, todayISO, choreOn, DAYS, fmtTime, parseISO } from "@/lib/family";
import { cn } from "@/lib/utils";
import type { Chore } from "@shared/schema";

export default function ChoresPage() {
  const { data } = useFamily();
  const week = weekDates();
  const today = todayISO();
  const { data: logs = [] } = useChoreLog(week[0], week[6]);
  const setLog = useApi("PUT", "/api/chore-log");
  const { id: viewerId } = useViewer();
  const [dlg, setDlg] = React.useState<{ chore?: Chore | null; memberId?: number } | null>(null);
  const [cat, setCat] = React.useState<string>("All");
  const [goalFor, setGoalFor] = React.useState<number | null>(null);
  const { data: goals = [] } = useQuery<Goal[]>({ queryKey: ["/api/goals"], refetchInterval: 15000 });
  const [gStars, setGStars] = React.useState("");
  const [gReward, setGReward] = React.useState("");
  const saveGoal = useApi<{ memberId: number; stars: number; reward: string }>("PUT", (v) => `/api/goals/${v.memberId}`);

  if (!data) return <div className="h-64 animate-pulse rounded-lg bg-muted" />;
  const kids = data.members.filter((m) => m.role === "kid");
  const viewer = data.members.find((m) => m.id === viewerId);
  const key = (c: number, d: string) => `${c}|${d}`;
  const doneSet = new Set(logs.map((l) => key(l.choreId, l.date)));
  const pointsOf = (kidId: number) =>
    data.chores.filter((c) => c.memberId === kidId).reduce((n, c) => n + week.filter((d) => doneSet.has(key(c.id, d))).length * c.points, 0);
  const ranked = [...kids].sort((a, b) => pointsOf(b.id) - pointsOf(a.id));
  const wkLabel = `${parseISO(week[0]).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${parseISO(week[6]).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;

  return (
    <>
      <PageHead
        title="Chore chart"
        sub={`Week of ${wkLabel}. Tap a box to check it off; tap a chore name to edit it.`}
        action={<Button onClick={() => setDlg({ chore: null })} data-testid="button-add-chore"><Plus className="mr-1.5 h-4 w-4" />New chore</Button>}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {ranked.map((k, i) => {
          const g = goals.find((x) => x.memberId === k.id);
          const pts = pointsOf(k.id);
          return (
            <div key={k.id} className="rounded-lg border border-card-border bg-card px-4 py-3" data-testid={`stars-${k.id}`}>
              <div className="flex items-center gap-3">
                <Avatar m={k} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{k.name}</div>
                  <div className="text-[12px] text-muted-foreground">{i === 0 && pts > 0 ? "Leading this week" : "Stars this week"}</div>
                </div>
                <div className="num flex items-center gap-1 text-[22px] font-semibold"><Star className="h-4 w-4 fill-[hsl(var(--signal-warn))] text-[hsl(var(--signal-warn))]" />{pts}</div>
              </div>
              <div className="mt-2.5">
                {g ? <Progress value={Math.min(pts, g.stars)} max={g.stars} color={k.color} /> : null}
                <button className="mt-1.5 flex items-center gap-1 text-left text-[12px] text-muted-foreground hover:text-foreground" data-testid={`goal-${k.id}`}
                  onClick={() => { setGoalFor(k.id); setGStars(String(g?.stars ?? "")); setGReward(g?.reward ?? ""); }}>
                  <Pencil className="h-3 w-3 shrink-0" />
                  {g ? <span><span className="num">{pts}/{g.stars}</span> {g.reward ? `for ${g.reward}` : "weekly goal"}{pts >= g.stars ? " · reached" : ""}</span> : "Set a weekly goal and reward"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
        {["All", ...CATEGORIES.filter((c) => data.chores.some((x) => x.category === c))].map((c) => (
          <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} data-testid={`cat-${c}`}
            className={cn("h-8 rounded-full border px-3 text-[12.5px] font-medium transition-colors", cat === c ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}>{c}</button>
        ))}
      </div>

      <div className="space-y-5">
        {kids.map((kid) => {
          const list = data.chores.filter((c) => c.memberId === kid.id && (cat === "All" || c.category === cat));
          const scheduled = list.flatMap((c) => week.filter((d) => choreOn(c, d)).map((d) => key(c.id, d)));
          const nDone = scheduled.filter((k) => doneSet.has(k)).length;
          return (
            <Section
              key={kid.id}
              title={kid.name}
              aside={
                <div className="flex items-center gap-3">
                  <span className="num text-[12px] text-muted-foreground">{nDone}/{scheduled.length}</span>
                  <Button size="sm" variant="outline" className="h-7" onClick={() => setDlg({ chore: null, memberId: kid.id })} data-testid={`button-add-chore-${kid.id}`}><Plus className="mr-1 h-3.5 w-3.5" />Add</Button>
                </div>
              }
            >
              <div className="px-4 pt-3"><Progress value={nDone} max={scheduled.length} color={kid.color} /></div>
              {list.length === 0 ? <Empty>No chores yet for {kid.name}.</Empty> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-separate border-spacing-0 text-[13.5px]">
                    <thead>
                      <tr>
                        <th className="px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Chore</th>
                        {week.map((d, i) => (
                          <th key={d} className={cn("w-[52px] px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wider", d === today ? "text-[hsl(var(--ring))]" : "text-muted-foreground")}>
                            <div>{DAYS[i]}</div>
                            <div className="num text-[10.5px] font-normal">{parseISO(d).getDate()}</div>
                          </th>
                        ))}
                        <th className="w-[44px] px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Stars</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((c) => (
                        <tr key={c.id} data-testid={`chore-row-${c.id}`}>
                          <td className="border-t border-border/60 px-4 py-2">
                            <button className={cn("text-left font-medium hover:underline", c.paused && "text-muted-foreground line-through")} onClick={() => setDlg({ chore: c })} data-testid={`edit-chore-${c.id}`}>{c.title}</button>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-muted-foreground">
                              {c.timeOfDay && <span className="num">{fmtTime(c.timeOfDay)}</span>}
                              <span>{c.category}</span>
                              {c.helper ? <span className="inline-flex items-center gap-0.5 font-medium text-[hsl(var(--signal-info))]"><HandHelping className="h-3 w-3" />with a parent</span> : null}
                              {c.paused ? <span className="font-semibold">Paused</span> : null}
                            </div>
                            {c.notes && <div className="mt-0.5 max-w-[320px] text-[11.5px] leading-snug text-muted-foreground">{c.notes}</div>}
                          </td>
                          {week.map((d) => {
                            const on = choreOn(c, d);
                            const isDone = doneSet.has(key(c.id, d));
                            return (
                              <td key={d} className={cn("border-t border-border/60 px-1 py-2 text-center", d === today && "bg-[hsl(var(--ring)/0.06)]")}>
                                {on ? (
                                  <Tick
                                    checked={isDone} color={kid.color} size={26}
                                    label={`${c.title}, ${DAYS[week.indexOf(d)]}`}
                                    onChange={(v) => setLog.mutate({ choreId: c.id, date: d, done: v, doneBy: viewerId, by: viewer?.name, title: `${kid.name}: ${c.title}` })}
                                  />
                                ) : <span className="text-muted-foreground/40" aria-hidden>·</span>}
                              </td>
                            );
                          })}
                          <td className="num border-t border-border/60 px-3 py-2 text-right text-muted-foreground">+{c.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          );
        })}
      </div>
      <Dialog open={goalFor != null} onOpenChange={(o) => !o && setGoalFor(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-serif">Weekly goal for {data.members.find((m) => m.id === goalFor)?.name}</DialogTitle>
            <DialogDescription>Reach the star total by Sunday to earn the reward. Leave stars empty to remove the goal.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <label className="space-y-1.5 text-[12px] font-semibold text-muted-foreground">Stars needed
              <Input type="number" min={0} value={gStars} onChange={(e) => setGStars(e.target.value)} className="font-normal text-foreground" data-testid="input-goal-stars" />
            </label>
            <label className="space-y-1.5 text-[12px] font-semibold text-muted-foreground">Reward
              <Input value={gReward} onChange={(e) => setGReward(e.target.value)} placeholder="Ice cream trip" className="font-normal text-foreground" data-testid="input-goal-reward" />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGoalFor(null)}>Cancel</Button>
            <Button data-testid="button-goal-save" onClick={async () => { await saveGoal.mutateAsync({ memberId: goalFor!, stars: Number(gStars) || 0, reward: gReward }); setGoalFor(null); }}>Save goal</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ChoreDialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} chore={dlg?.chore} defaultMemberId={dlg?.memberId} />
    </>
  );
}
