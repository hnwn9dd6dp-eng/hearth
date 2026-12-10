import * as React from "react";
import { Switch, Route, Router, Link, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { CalendarCheck, CalendarDays, ListChecks, House, ShoppingCart, Users } from "lucide-react";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Avatar } from "@/components/bits";
import TodayPage from "@/pages/today";
import ChoresPage from "@/pages/chores";
import HomePage from "@/pages/home";
import ShoppingPage from "@/pages/shopping";
import CalendarPage from "@/pages/calendar";
import FamilyPage from "@/pages/family";
import NotFound from "@/pages/not-found";
import { ViewerContext, useFamily, relativeTime } from "@/lib/family";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Today", icon: CalendarCheck },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/chores", label: "Chores", icon: ListChecks },
  { href: "/home", label: "Home", icon: House },
  { href: "/shopping", label: "Shopping", icon: ShoppingCart },
  { href: "/family", label: "Family", icon: Users },
];

function Header() {
  const [location] = useLocation();
  const { data, dataUpdatedAt } = useFamily();
  const viewer = React.useContext(ViewerContext);
  const parents = data?.members.filter((m) => m.role === "parent") ?? [];
  const [, tick] = React.useState(0);
  React.useEffect(() => { const i = setInterval(() => tick((t) => t + 1), 20000); return () => clearInterval(i); }, []);
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/92 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-[1100px] items-center gap-4 px-4 md:h-16 md:px-6">
        <Link href="/" className="font-serif text-[19px] font-extrabold tracking-tight">Hearth</Link>
        <nav aria-label="Main" className="ml-2 hidden h-16 items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} data-testid={`nav-${n.label.toLowerCase()}`}
              className={cn("-mb-px flex h-16 items-center border-b-2 px-3 text-[13.5px] font-medium transition-colors", location === n.href ? "border-[hsl(var(--ring))] text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{n.label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {dataUpdatedAt > 0 && <span className="hidden text-[11.5px] text-muted-foreground lg:inline" data-testid="text-updated">Synced {relativeTime(new Date(dataUpdatedAt).toISOString())}</span>}
          <div className="flex items-center gap-1 rounded-full border border-border bg-card p-0.5" role="group" aria-label="Who is using this device">
            {parents.map((p) => (
              <button key={p.id} onClick={() => viewer.set(p.id)} aria-pressed={viewer.id === p.id} data-testid={`viewer-${p.id}`}
                className={cn("flex h-8 items-center gap-1.5 rounded-full pl-1 pr-3 text-[12.5px] font-medium transition-colors", viewer.id === p.id ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}>
                <Avatar m={p} size={22} />{p.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}

function BottomNav() {
  const [location] = useLocation();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="grid grid-cols-6">
        {NAV.map((n) => {
          const active = location === n.href;
          return (
            <li key={n.href}>
              <Link href={n.href} data-testid={`tab-${n.label.toLowerCase()}`} aria-current={active ? "page" : undefined}
                className={cn("flex h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium", active ? "text-foreground" : "text-muted-foreground")}>
                <n.icon className={cn("h-5 w-5", active && "text-[hsl(var(--ring))]")} strokeWidth={active ? 2.4 : 1.9} />{n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Shell() {
  const { data } = useFamily();
  const [viewerId, setViewerId] = React.useState<number | null>(null);
  const firstParent = data?.members.find((m) => m.role === "parent")?.id ?? null;
  const id = viewerId ?? firstParent;
  return (
    <ViewerContext.Provider value={{ id, set: setViewerId }}>
      <div className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-[1100px] flex-1 px-4 pb-24 pt-6 md:px-6 md:pb-10">
          <Switch>
            <Route path="/" component={TodayPage} />
            <Route path="/calendar" component={CalendarPage} />
            <Route path="/chores" component={ChoresPage} />
            <Route path="/home" component={HomePage} />
            <Route path="/shopping" component={ShoppingPage} />
            <Route path="/family" component={FamilyPage} />
            <Route component={NotFound} />
          </Switch>
        </main>
        <BottomNav />
      </div>
    </ViewerContext.Provider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router hook={useHashLocation}><Shell /></Router>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
