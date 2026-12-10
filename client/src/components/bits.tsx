import * as React from "react";
import { Check } from "lucide-react";
import type { Member } from "@shared/schema";
import { initials } from "@/lib/family";
import { cn } from "@/lib/utils";

export function Avatar({ m, size = 24, className }: { m?: Member | null; size?: number; className?: string }) {
  if (!m)
    return (
      <span
        className={cn("inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-border text-[10px] text-muted-foreground", className)}
        style={{ width: size, height: size }}
        aria-label="Unassigned"
      >
        ?
      </span>
    );
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white", className)}
      style={{ width: size, height: size, background: m.color, fontSize: size * 0.46 }}
      aria-label={m.name}
    >
      {initials(m.name)}
    </span>
  );
}

export function Tick({ checked, onChange, label, size = 22, color }: { checked: boolean; onChange: (v: boolean) => void; label: string; size?: number; color?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => { e.stopPropagation(); onChange(!checked); }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-1",
        checked ? "border-transparent text-white" : "border-[hsl(var(--border))] bg-card hover:border-foreground/40",
      )}
      style={{ width: size, height: size, background: checked ? color || "hsl(var(--primary))" : undefined }}
    >
      {checked && <Check style={{ width: size * 0.62, height: size * 0.62 }} strokeWidth={3} />}
    </button>
  );
}

export function Section({ title, aside, children, className }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-card-border bg-card", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-card-border px-4 py-3">
        <h2 className="font-serif text-[15px] font-bold tracking-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function PageHead({ title, sub, action }: { title: string; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-[26px] font-extrabold leading-tight tracking-tight md:text-[30px]">{title}</h1>
        {sub && <p className="mt-0.5 text-[13.5px] text-muted-foreground">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Progress({ value, max, color }: { value: number; max: number; color?: string }) {
  const pct = max === 0 ? 0 : Math.round((value / max) * 100);
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color || "hsl(var(--primary))" }} />
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-center text-[13.5px] text-muted-foreground">{children}</p>;
}

export const toneClass = {
  late: "text-[hsl(var(--signal-critical))] font-semibold",
  soon: "text-[hsl(var(--signal-warn))] font-medium",
  calm: "text-muted-foreground",
  done: "text-muted-foreground",
} as const;
