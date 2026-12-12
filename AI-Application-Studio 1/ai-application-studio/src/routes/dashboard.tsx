import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ScanLine,
  CheckCircle2,
  AlertTriangle,
  Bell,
  Scale,
  Leaf,
  ArrowUpRight,
  Clock,
  Loader2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { CategoryBadge, VerificationBadge } from "@/components/VerificationBadge";
import { ApiError, isBackendConfigured, scanwiseApi } from "@/lib/api/client";
import { SAMPLE_REMINDERS, SAMPLE_SCAN_ACTIVITY, SAMPLE_SCANS, SAMPLE_USER } from "@/lib/sample-data";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — ScanWise AI" },
      { name: "description", content: "Overview of your recent scans, allergen alerts, and expiry reminders." },
      { property: "og:title", content: "Dashboard — ScanWise AI" },
      { property: "og:description", content: "Track verified product reports and expiry reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: scanwiseApi.getMe,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const dashboardQuery = useQuery({
    queryKey: ["dashboard"],
    queryFn: scanwiseApi.getDashboard,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const remindersQuery = useQuery({
    queryKey: ["reminders"],
    queryFn: scanwiseApi.getReminders,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const isAuthError =
    isBackendConfigured &&
    dashboardQuery.error instanceof ApiError &&
    dashboardQuery.error.status === 401;

  const user = isBackendConfigured ? meQuery.data : SAMPLE_USER;
  const scans = isBackendConfigured ? (dashboardQuery.data?.recent_scans ?? []) : SAMPLE_SCANS;
  const activity = isBackendConfigured ? (dashboardQuery.data?.activity ?? []) : SAMPLE_SCAN_ACTIVITY;
  const reminders = isBackendConfigured ? (remindersQuery.data?.items ?? []) : SAMPLE_REMINDERS;

  const totalScans = isBackendConfigured ? (dashboardQuery.data?.total_scans ?? 0) : SAMPLE_SCANS.length;
  const completedCount = isBackendConfigured
    ? (dashboardQuery.data?.verified_reports ?? 0)
    : SAMPLE_SCANS.filter((s) => s.state === "complete").length;
  const allergenAlertCount = isBackendConfigured
    ? (dashboardQuery.data?.allergen_alert_count ?? 0)
    : SAMPLE_SCANS.filter((s) => s.allergenPotentialMatches.length > 0).length;
  const remindersCount = isBackendConfigured
    ? (dashboardQuery.data?.reminders_count ?? reminders.length)
    : SAMPLE_REMINDERS.length;

  const subtitle = isBackendConfigured
    ? user
      ? `Welcome back, ${user.name}`
      : "Live workspace"
    : `Welcome back, ${SAMPLE_USER.name} · Preview data shown until FastAPI backend is connected`;

  return (
    <AppShell
      samplePreview={!isBackendConfigured}
      title="Dashboard"
      subtitle={subtitle}
      actions={
        <Link
          to="/scan"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <ScanLine className="h-4 w-4" />
          New Scan
        </Link>
      }
    >
      {isBackendConfigured && dashboardQuery.isLoading && (
        <div role="status" className="mb-6 flex items-center gap-2 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading your dashboard from FastAPI…
        </div>
      )}

      {isAuthError && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-5">
          <div>
            <p className="text-sm font-semibold">Sign in to view your live dashboard</p>
            <p className="text-xs text-muted-foreground">Your FastAPI backend is connected. Sign in to load your scan history, allergens, and expiry reminders.</p>
          </div>
          <Button asChild size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      )}

      {isBackendConfigured && dashboardQuery.isError && !isAuthError && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <span>{dashboardQuery.error instanceof Error ? dashboardQuery.error.message : "Could not load dashboard."}</span>
          <Button variant="outline" size="sm" onClick={() => dashboardQuery.refetch()}>
            Retry
          </Button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Scans</span>
            <ScanLine className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{totalScans}</p>
          <p className="mt-1 text-xs text-muted-foreground">Barcode & label uploads</p>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Verified Reports</span>
            <CheckCircle2 className="h-4 w-4 text-verified-foreground" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{completedCount}</p>
          <p className="mt-1 text-xs text-muted-foreground">Cited with source IDs</p>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Potential Allergen Flags</span>
            <AlertTriangle className="h-4 w-4 text-partial-foreground" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{allergenAlertCount}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {user?.declaredAllergens.length
              ? `Checked vs ${user.declaredAllergens.join(", ")}`
              : "No allergens declared"}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Expiry Reminders</span>
            <Bell className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{remindersCount}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {reminders[0]?.expiryDate ? `Next: ${reminders[0].expiryDate}` : "None scheduled"}
          </p>
        </div>
      </div>

      {/* Activity Chart & Quick Tools */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-border bg-card p-5 lg:col-span-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Weekly Scan Activity</h2>
              <p className="text-xs text-muted-foreground">Barcode cache hits vs OCR label photo scans</p>
            </div>
          </div>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activity} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <YAxis tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="barcode" name="Barcode" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="photo" name="Label Photo (OCR)" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-4">
          <div className="rounded-lg border border-border bg-card p-5">
            <h2 className="text-base font-semibold">Quick Actions</h2>
            <div className="mt-3 space-y-2">
              <Link
                to="/compare"
                className="flex items-center justify-between rounded-lg border border-border p-3 text-sm font-medium transition-colors hover:bg-muted"
              >
                <span className="flex items-center gap-2.5">
                  <Scale className="h-4 w-4 text-primary" /> Compare 2–5 Variants
                </span>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
              </Link>
              <Link
                to="/nature-first"
                className="flex items-center justify-between rounded-lg border border-border p-3 text-sm font-medium transition-colors hover:bg-muted"
              >
                <span className="flex items-center gap-2.5">
                  <Leaf className="h-4 w-4 text-primary" /> NatureFirst Nutrient Lookup
                </span>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
              </Link>
              <Link
                to="/history"
                className="flex items-center justify-between rounded-lg border border-border p-3 text-sm font-medium transition-colors hover:bg-muted"
              >
                <span className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-primary" /> Expiry Reminders & Allergens
                </span>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-5">
            <h2 className="text-sm font-semibold">Upcoming Expiries</h2>
            {reminders.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">No upcoming expiry reminders.</p>
            ) : (
              <ul className="mt-3 space-y-2.5 text-xs">
                {reminders.slice(0, 5).map((rem) => (
                  <li key={rem.id} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{rem.brand} {rem.productName}</span>
                    <span className="shrink-0 font-mono text-muted-foreground">{rem.expiryDate}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Recent Scans Table */}
      <div className="mt-6 rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-base font-semibold">Recent Scans</h2>
          <Link to="/history" className="text-xs font-medium text-primary hover:underline">
            View full history →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Confidence</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {scans.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-muted-foreground">
                    No scans yet. Start by scanning a barcode or uploading a label photo.
                  </td>
                </tr>
              ) : (
                scans.map((scan) => (
                  <tr key={scan.id} className="hover:bg-muted/30">
                    <td className="px-5 py-3.5">
                      <p className="font-medium">{scan.brand} {scan.productName}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {scan.barcode ?? "Photo OCR"} · {scan.packSize ?? "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <CategoryBadge category={scan.category} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      {Math.round(scan.confidence * 100)}%
                    </td>
                    <td className="px-4 py-3.5">
                      {scan.state === "complete" ? (
                        <VerificationBadge status="verified" />
                      ) : (
                        <VerificationBadge status="partially_verified" />
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {scan.reportId ? (
                        <Link
                          to="/report/$id"
                          params={{ id: scan.reportId }}
                          className="font-medium text-primary hover:underline"
                        >
                          Open report
                        </Link>
                      ) : (
                        <Link to="/scan" className="font-medium text-partial-foreground hover:underline">
                          Confirm fields
                        </Link>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
