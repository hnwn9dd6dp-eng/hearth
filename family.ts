import { useQuery, useMutation } from "@tanstack/react-query";
import * as React from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Member, Chore, ChoreLog, Todo, ShopItem, Activity } from "@shared/schema";

export type Bootstrap = { members: Member[]; chores: Chore[]; todos: Todo[]; shopping: ShopItem[]; activity: Activity[] };

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const p2 = (n: number) => String(n).padStart(2, "0");
export const toISO = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const todayISO = () => toISO(new Date());
export const parseISO = (s: string) => new Date(s + "T12:00:00");
export const dowOf = (iso: string) => (parseISO(iso).getDay() + 6) % 7; // Mon=0
export function weekDates(anchor = new Date()): string[] {
  const d = new Date(anchor); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return toISO(x); });
}
export const daysBetween = (a: string, b: string) => Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
export function fmtDate(iso: string) {
  if (!iso) return "No date";
  return parseISO(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
export function dueLabel(iso: string, done: boolean): { text: string; tone: "late" | "soon" | "calm" | "done" } {
  if (done) return { text: "Done", tone: "done" };
  if (!iso) return { text: "Anytime", tone: "calm" };
  const n = daysBetween(todayISO(), iso);
  if (n < 0) return { text: `${-n}d late`, tone: "late" };
  if (n === 0) return { text: "Today", tone: "soon" };
  if (n === 1) return { text: "Tomorrow", tone: "soon" };
  if (n <= 7) return { text: `${fmtDate(iso)} · in ${n}d`, tone: "soon" };
  return { text: fmtDate(iso), tone: "calm" };
}
export function fmtTime(t: string) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${p2(m)} ${h >= 12 ? "PM" : "AM"}`;
}
export const initials = (n: string) => n.trim().slice(0, 1).toUpperCase();
export function relativeTime(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
export const choreOn = (c: Chore, iso: string) => !c.paused && c.days.split(",").includes(String(dowOf(iso)));

export function useFamily() {
  return useQuery<Bootstrap>({ queryKey: ["/api/bootstrap"], refetchInterval: 15000, refetchOnWindowFocus: true });
}
export function useChoreLog(from: string, to: string) {
  return useQuery<ChoreLog[]>({ queryKey: [`/api/chore-log?from=${from}&to=${to}`], refetchInterval: 15000 });
}
export const invalidateAll = () => queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api") });

export function useApi<V = any>(method: string, url: string | ((v: V) => string)) {
  return useMutation({
    mutationFn: async (v: V) => (await apiRequest(method, typeof url === "function" ? url(v) : url, v)).json(),
    onSuccess: invalidateAll,
  });
}

// "Who's using this" — kept in memory (no browser storage in this environment).
type Viewer = { id: number | null; set: (id: number) => void };
export const ViewerContext = React.createContext<Viewer>({ id: null, set: () => {} });
export const useViewer = () => React.useContext(ViewerContext);
