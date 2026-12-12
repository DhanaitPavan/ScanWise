import { Button } from "@/components/ui/button";
import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ScanLine,
  Scale,
  Leaf,
  History,
  ShieldCheck,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { getApiBaseUrl, isBackendConfigured, scanwiseApi, setStoredToken } from "@/lib/api/client";

const NAV_ITEMS = [
  { to: "/dashboard" as const, label: "Dashboard", icon: LayoutDashboard },
  { to: "/scan" as const, label: "New Scan", icon: ScanLine },
  { to: "/compare" as const, label: "Compare", icon: Scale },
  { to: "/nature-first" as const, label: "NatureFirst", icon: Leaf },
  { to: "/history" as const, label: "History & Alerts", icon: History },
  { to: "/admin" as const, label: "Admin Console", icon: ShieldCheck },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
  samplePreview = true,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  samplePreview?: boolean;
}) {
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const queryClient = useQueryClient();
  const { data: currentUser } = useQuery({
    queryKey: ["me"],
    queryFn: scanwiseApi.getMe,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5">
          <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-normal">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ScanLine className="h-4 w-4" />
            </span>
            <span className="text-base">ScanWise AI</span>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = pathname === to || (to !== "/dashboard" && pathname.startsWith(to));
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-4">
          <div className="rounded-lg border border-border bg-card p-3 text-xs">
            <p className="font-medium text-foreground">FastAPI Endpoint</p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
              {getApiBaseUrl()}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{currentUser?.name ?? "Preview account"}</p>
              <p className="truncate text-xs text-muted-foreground">{currentUser?.email ?? "Not signed in"}</p>
            </div>
            <Link
              to="/login"
              onClick={() => {
                setStoredToken(null);
                queryClient.removeQueries({ queryKey: ["me"] });
                if (isBackendConfigured) void scanwiseApi.logout().catch(() => {});
              }}
              aria-label="Sign out"
              className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/30 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 flex w-64 flex-col bg-sidebar shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
              <span className="flex items-center gap-2 font-semibold">
                <ScanLine className="h-4 w-4 text-primary" />
                ScanWise AI
              </span>
              <Button variant="plain"
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                const active = pathname === to || (to !== "/dashboard" && pathname.startsWith(to));
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="plain"
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-2 text-foreground hover:bg-muted lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-normal sm:text-xl">{title}</h1>
              {subtitle && <p className="hidden truncate text-xs text-muted-foreground sm:block">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-xs text-muted-foreground">
            <span>{samplePreview ? <><strong className="text-foreground">Sample preview.</strong> Illustrative products and citations—not a real scan or verified advice.</> : <><strong className="text-foreground">Product report.</strong> Evidence supplied by your connected service.</>}</span>
            <span>{isBackendConfigured ? "FastAPI configured" : "FastAPI not connected"}</span>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}