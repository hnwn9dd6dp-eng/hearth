import * as React from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, Section, Tick, PageHead, Empty } from "@/components/bits";
import { LISTS } from "@shared/schema";
import { useFamily, useApi, useViewer } from "@/lib/family";
import { cn } from "@/lib/utils";

export default function ShoppingPage() {
  const { data } = useFamily();
  const { id: viewerId } = useViewer();
  const [list, setList] = React.useState<string>(LISTS[0]);
  const [name, setName] = React.useState("");
  const [qty, setQty] = React.useState("");
  const add = useApi("POST", "/api/shopping");
  const patch = useApi<any>("PATCH", (v) => `/api/shopping/${v.id}`);
  const del = useApi<any>("DELETE", (v) => `/api/shopping/${v.id}`);
  const clear = useApi("POST", "/api/shopping/clear");
  const nameRef = React.useRef<HTMLInputElement>(null);

  if (!data) return <div className="h-64 animate-pulse rounded-lg bg-muted" />;
  const viewer = data.members.find((m) => m.id === viewerId);
  const items = data.shopping.filter((s) => s.list === list);
  const todo = items.filter((s) => !s.done);
  const got = items.filter((s) => s.done);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await add.mutateAsync({ list, name: name.trim(), qty: qty.trim(), addedBy: viewerId });
    setName(""); setQty(""); nameRef.current?.focus();
  };

  const Row = ({ s }: { s: (typeof items)[number] }) => (
    <li className="group flex min-h-[48px] items-center gap-3 px-3 py-1.5" data-testid={`item-${s.id}`}>
      <Tick checked={!!s.done} label={s.name} onChange={(v) => patch.mutate({ id: s.id, done: v ? 1 : 0 })} size={24} />
      <span className={cn("min-w-0 flex-1 truncate", s.done ? "text-muted-foreground line-through" : "font-medium")}>{s.name}</span>
      {s.qty && <span className="num text-[12px] text-muted-foreground">{s.qty}</span>}
      <Avatar m={data.members.find((m) => m.id === s.addedBy)} size={20} />
      <button aria-label={`Remove ${s.name}`} onClick={() => del.mutate({ id: s.id })} className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground" data-testid={`remove-${s.id}`}><X className="h-4 w-4" /></button>
    </li>
  );

  return (
    <>
      <PageHead title="Shopping lists" sub="Either of you can add from anywhere; checks sync within seconds." />
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Lists">
        {LISTS.map((l) => {
          const n = data.shopping.filter((s) => s.list === l && !s.done).length;
          return (
            <button key={l} role="tab" aria-selected={list === l} onClick={() => setList(l)} data-testid={`list-${l}`}
              className={cn("flex h-10 items-center gap-2 rounded-md border px-3.5 text-[13.5px] font-medium transition-colors", list === l ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}>
              {l}<span className={cn("num rounded-full px-1.5 text-[11px]", list === l ? "bg-white/20" : "bg-muted")}>{n}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={submit} className="mb-4 flex gap-2" aria-label={`Add to ${list}`}>
        <Input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder={`Add to ${list}`} className="h-11 flex-1 text-[15px]" data-testid="input-item-name" />
        <Input value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="h-11 w-20 sm:w-28" aria-label="Quantity" data-testid="input-item-qty" />
        <Button type="submit" className="h-11 px-4" disabled={!name.trim()} data-testid="button-add-item"><Plus className="mr-1 h-4 w-4" />Add</Button>
      </form>

      <Section title="To buy" aside={<span className="num text-[12px] text-muted-foreground">{todo.length}</span>}>
        {todo.length === 0 ? <Empty>This list is empty. Add the first item above.</Empty> : <ul className="divide-y divide-border/60 px-1 py-1">{todo.map((s) => <Row key={s.id} s={s} />)}</ul>}
      </Section>
      {got.length > 0 && (
        <Section className="mt-5" title="In the cart" aside={
          <Button size="sm" variant="outline" className="h-7" onClick={() => clear.mutate({ list, by: viewer?.name })} data-testid="button-clear-checked">Clear {got.length}</Button>
        }>
          <ul className="divide-y divide-border/60 px-1 py-1">{got.map((s) => <Row key={s.id} s={s} />)}</ul>
        </Section>
      )}
    </>
  );
}
