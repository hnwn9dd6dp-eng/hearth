import * as React from "react";
import { Plus, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, Section, Tick, PageHead, Empty, toneClass } from "@/components/bits";
import { TodoDialog } from "@/components/forms";
import { AREAS } from "@shared/schema";
import type { Todo } from "@shared/schema";
import { useFamily, useApi, useViewer, dueLabel, todayISO, daysBetween, fmtDate } from "@/lib/family";
import { cn } from "@/lib/utils";

export default function HomePage() {
  const { data } = useFamily();
  const { id: viewerId } = useViewer();
  const patch = useApi<any>("PATCH", (v) => `/api/todos/${v.id}`);
  const [dlg, setDlg] = React.useState<{ todo: Todo | null } | null>(null);
  const [area, setArea] = React.useState<string>("All");
  const [owner, setOwner] = React.useState<string>("All");

  if (!data) return <div className="h-64 animate-pulse rounded-lg bg-muted" />;
  const today = todayISO();
  const viewer = data.members.find((m) => m.id === viewerId);
  const parents = data.members.filter((m) => m.role === "parent");
  const all = data.todos.filter((t) => (area === "All" || t.area === area) && (owner === "All" || (owner === "None" ? t.memberId == null : String(t.memberId) === owner)));
  const open = all.filter((t) => !t.done);
  const groups: [string, Todo[]][] = [
    ["Overdue", open.filter((t) => t.dueOn && t.dueOn < today)],
    ["This week", open.filter((t) => t.dueOn && t.dueOn >= today && daysBetween(today, t.dueOn) <= 7)],
    ["Later", open.filter((t) => t.dueOn && daysBetween(today, t.dueOn) > 7)],
    ["No date", open.filter((t) => !t.dueOn)],
  ];
  const doneList = all.filter((t) => t.done).sort((a, b) => b.doneOn.localeCompare(a.doneOn)).slice(0, 5);
  const areas = ["All", ...AREAS.filter((a) => data.todos.some((t) => t.area === a))];

  const Row = ({ t }: { t: Todo }) => {
    const d = dueLabel(t.dueOn, !!t.done);
    return (
      <li className="flex min-h-[52px] items-center gap-3 px-3 py-2" data-testid={`todo-${t.id}`}>
        <Tick checked={!!t.done} label={`Finish ${t.title}`} onChange={(v) => patch.mutate({ id: t.id, done: v ? 1 : 0, doneOn: v ? today : "", by: viewer?.name })} />
        <button className="min-w-0 flex-1 text-left" onClick={() => setDlg({ todo: t })} data-testid={`open-todo-${t.id}`}>
          <div className={cn("truncate font-medium", t.done && "text-muted-foreground line-through")}>{t.title}</div>
          <div className="flex flex-wrap items-center gap-x-2 text-[12px] text-muted-foreground">
            <span className={toneClass[d.tone]}>{t.done ? `Done ${fmtDate(t.doneOn)}` : d.text}</span>
            <span>· {t.area}</span>
            {t.repeat !== "none" && <span className="inline-flex items-center gap-0.5"><Repeat className="h-3 w-3" />{t.repeat}</span>}
          </div>
        </button>
        <Avatar m={data.members.find((m) => m.id === t.memberId)} size={24} />
      </li>
    );
  };

  return (
    <>
      <PageHead
        title="Home and property"
        sub="Repairs, seasonal jobs, and errands. Repeating jobs come back on their own when finished."
        action={<Button onClick={() => setDlg({ todo: null })} data-testid="button-add-todo"><Plus className="mr-1.5 h-4 w-4" />New to-do</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by area">
          {areas.map((a) => (
            <button key={a} onClick={() => setArea(a)} aria-pressed={area === a} data-testid={`area-${a}`}
              className={cn("h-8 rounded-full border px-3 text-[12.5px] font-medium transition-colors", area === a ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}>{a}</button>
          ))}
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Filter by owner">
          {[{ id: "All", label: "Everyone" }, ...parents.map((p) => ({ id: String(p.id), label: p.name })), { id: "None", label: "Unassigned" }].map((o) => (
            <button key={o.id} onClick={() => setOwner(o.id)} aria-pressed={owner === o.id} data-testid={`owner-${o.id}`}
              className={cn("h-8 rounded-md px-2.5 text-[12.5px] font-medium", owner === o.id ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}>{o.label}</button>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        {groups.map(([label, items]) =>
          items.length === 0 ? null : (
            <Section key={label} title={label} aside={<span className={cn("num text-[12px]", label === "Overdue" ? "font-semibold text-[hsl(var(--signal-critical))]" : "text-muted-foreground")}>{items.length}</span>}>
              <ul className="divide-y divide-border/60 px-1 py-1">{items.map((t) => <Row key={t.id} t={t} />)}</ul>
            </Section>
          ),
        )}
        {open.length === 0 && <Section title="All clear"><Empty>Nothing open for this filter.</Empty></Section>}
        {doneList.length > 0 && (
          <Section title="Recently finished">
            <ul className="divide-y divide-border/60 px-1 py-1">{doneList.map((t) => <Row key={t.id} t={t} />)}</ul>
          </Section>
        )}
      </div>
      <TodoDialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} todo={dlg?.todo} />
    </>
  );
}
