import * as React from "react";
import { BellRing, Plus, Trash2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, Section, PageHead, Empty } from "@/components/bits";
import { MEMBER_COLORS } from "@shared/schema";
import { useFamily, useApi, todayISO, fmtTime, relativeTime, useViewer } from "@/lib/family";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RemindersPanel } from "@/components/reminders-panel";

export default function FamilyPage() {
  const { data } = useFamily();
  const today = todayISO();
  const { data: rem } = useQuery<{ chores: any[]; todos: any[] }>({ queryKey: [`/api/reminders?today=${today}`], refetchInterval: 15000 });
  const upd = useApi<any>("PATCH", (v) => `/api/members/${v.id}`);
  const add = useApi("POST", "/api/members");
  const del = useApi<any>("DELETE", (v) => `/api/members/${v.id}`);
  const [name, setName] = React.useState("");
  const [role, setRole] = React.useState<"kid" | "parent">("kid");
  const [confirm, setConfirm] = React.useState<number | null>(null);
  if (!data) return <div className="h-64 animate-pulse rounded-lg bg-muted" />;

  return (
    <>
      <PageHead title="Family and reminders" sub="Choose what gets sent to your phones, and who is in the household." />
      <Tabs defaultValue="reminders">
        <TabsList className="mb-4" data-testid="tabs-family">
          <TabsTrigger value="reminders" data-testid="tab-reminders">Reminders</TabsTrigger>
          <TabsTrigger value="people" data-testid="tab-people">People and phones</TabsTrigger>
        </TabsList>
        <TabsContent value="reminders"><RemindersPanel /></TabsContent>
        <TabsContent value="people">
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Household members">
          <ul className="divide-y divide-border/60 px-1 py-1">
            {data.members.map((m) => (
              <li key={m.id} className="flex min-h-[56px] items-center gap-3 px-3 py-2" data-testid={`member-${m.id}`}>
                <Avatar m={m} size={32} />
                <Input defaultValue={m.name} aria-label={`Name for ${m.name}`} className="h-9 flex-1"
                  onBlur={(e) => e.target.value.trim() && e.target.value !== m.name && upd.mutate({ id: m.id, name: e.target.value.trim() })} data-testid={`input-member-${m.id}`} />
                <div className="hidden gap-1 sm:flex" role="group" aria-label="Color">
                  {MEMBER_COLORS.map((c) => (
                    <button key={c} aria-label={`Color ${c}`} aria-pressed={m.color === c} onClick={() => upd.mutate({ id: m.id, color: c })}
                      className={cn("h-5 w-5 rounded-full border-2", m.color === c ? "border-foreground" : "border-transparent")} style={{ background: c }} />
                  ))}
                </div>
                <span className="w-12 text-[12px] capitalize text-muted-foreground">{m.role}</span>
                {confirm === m.id ? (
                  <Button size="sm" variant="destructive" className="h-8" onClick={() => { del.mutate({ id: m.id }); setConfirm(null); }}>Confirm</Button>
                ) : (
                  <button aria-label={`Remove ${m.name}`} onClick={() => setConfirm(m.id)} className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
                )}
              </li>
            ))}
          </ul>
          <form className="flex gap-2 border-t border-border/60 p-3" onSubmit={async (e) => { e.preventDefault(); if (!name.trim()) return; await add.mutateAsync({ name: name.trim(), role, color: MEMBER_COLORS[data.members.length % MEMBER_COLORS.length] }); setName(""); }}>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a person" aria-label="New member name" className="h-9 flex-1" data-testid="input-new-member" />
            <select value={role} onChange={(e) => setRole(e.target.value as any)} aria-label="Role" className="h-9 rounded-md border border-input bg-background px-2 text-[13px]">
              <option value="kid">Kid</option><option value="parent">Parent</option>
            </select>
            <Button type="submit" className="h-9" disabled={!name.trim()} data-testid="button-add-member"><Plus className="mr-1 h-4 w-4" />Add</Button>
          </form>
        </Section>

        <div className="space-y-5">
          <Section title="Reminders right now" aside={<BellRing className="h-4 w-4 text-muted-foreground" />}>
            {(rem?.chores.length ?? 0) + (rem?.todos.length ?? 0) === 0 ? <Empty>Nothing waiting. Reminders appear here when a chore with a reminder is not done, or a to-do is due.</Empty> : (
              <ul className="divide-y divide-border/60 px-1 py-1" data-testid="list-reminders">
                {rem!.chores.map((r) => (
                  <li key={`c${r.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[13.5px]">
                    <span><span className="font-semibold">{r.who}</span> · {r.title}</span>
                    <span className="num text-[12px] text-muted-foreground">{r.at ? fmtTime(r.at) : "Today"}</span>
                  </li>
                ))}
                {rem!.todos.map((r) => (
                  <li key={`t${r.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[13.5px]">
                    <span><span className="font-semibold">Home</span> · {r.title}</span>
                    <span className="num text-[12px] text-[hsl(var(--signal-critical))]">due {r.at.slice(5)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <PushCard />
        </div>
      </div>
        </TabsContent>
      </Tabs>
    </>
  );
}

type NotifyCfg = { topic: string; enabled: boolean; tz: string; digestTime: string; lastSent: string };
const ZONES = [
  ["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"], ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"],
];

function PushCard() {
  const { data: cfg } = useQuery<NotifyCfg>({ queryKey: ["/api/notify"], refetchInterval: 15000 });
  const { data: fam } = useFamily();
  const { id } = useViewer();
  const who = fam?.members.find((m) => m.id === id)?.name;
  const patch = useApi<Partial<NotifyCfg>>("PATCH", "/api/notify");
  const test = useApi<{ by?: string }>("POST", "/api/notify/test");
  const [sent, setSent] = React.useState<"" | "ok" | "err">("");
  if (!cfg) return null;
  const link = `https://ntfy.sh/${cfg.topic}`;
  return (
    <Section title="Phone push notifications" aside={<Switch checked={cfg.enabled} onCheckedChange={(v) => patch.mutate({ enabled: v })} aria-label="Notifications on" data-testid="switch-notify" />}>
      <div className="space-y-4 px-4 py-4 text-[13.5px] leading-relaxed">
        <p className="text-muted-foreground">Each of you installs the free ntfy app and joins the same private channel. Hearth then sends chore reminders at their set times and a morning list of home to-dos.</p>
        <ol className="space-y-2.5">
          <li className="flex gap-3"><span className="num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">1</span><span>On each phone, install <span className="font-semibold">ntfy</span> from the App Store or Google Play.</span></li>
          <li className="flex gap-3"><span className="num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">2</span><span>Tap <span className="font-semibold">+</span>, leave the server as ntfy.sh, and subscribe to this channel name:<code className="mt-1.5 block select-all rounded-md border border-border bg-muted/60 px-3 py-2 font-mono text-[13px]" data-testid="text-topic">{cfg.topic}</code></span></li>
          <li className="flex gap-3"><span className="num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">3</span><span>Press the test button below. Both phones should buzz.</span></li>
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={async () => { setSent(""); try { await test.mutateAsync({ by: who }); setSent("ok"); } catch { setSent("err"); } }} disabled={test.isPending} data-testid="button-test-push">Send test notification</Button>
          {sent === "ok" && <span className="text-[12.5px] text-[hsl(var(--signal-ok))]" role="status">Sent. Check both phones.</span>}
          {sent === "err" && <span className="text-[12.5px] text-[hsl(var(--signal-critical))]" role="status">Could not send. Try again in a minute.</span>}
        </div>
        <p className="text-[12px] text-muted-foreground">{cfg.lastSent ? `Last notification sent ${relativeTime(cfg.lastSent)}.` : "Nothing sent yet."} Anyone who knows the channel name can read it, so keep it to the two of you. Reminders stop when a chore is checked off before its time.</p>
      </div>
    </Section>
  );
}
