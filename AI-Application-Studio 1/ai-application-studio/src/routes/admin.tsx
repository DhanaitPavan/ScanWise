import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, Play } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { CategoryBadge } from "@/components/VerificationBadge";
import { ApiError, isBackendConfigured, scanwiseApi } from "@/lib/api/client";
import { SAMPLE_ADMIN_SOURCES, SAMPLE_REVIEW_QUEUE, SAMPLE_SAFETY_BLOCKS } from "@/lib/sample-data";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Console — ScanWise AI" },
      { property: "og:title", content: "Admin Console — ScanWise AI" },
      { property: "og:description", content: "Source registry, ingestion runs, review queue and safety-block log." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Source registry, ingestion runs, review queue and safety-block log." },
    ],
  }),
  component: AdminPage,
});

const TABS = ["Sources", "Ingestion runs", "Review queue", "Safety blocks"] as const;

function AdminPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Sources");
  const [running, setRunning] = useState<string | null>(null);
  const [resolving, setResolving] = useState<string | null>(null);
  const [sampleQueue, setSampleQueue] = useState(SAMPLE_REVIEW_QUEUE);

  const sourcesQuery = useQuery({
    queryKey: ["admin-sources"],
    queryFn: scanwiseApi.getAdminSources,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const runsQuery = useQuery({
    queryKey: ["admin-runs"],
    queryFn: scanwiseApi.getIngestionRuns,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const queueQuery = useQuery({
    queryKey: ["admin-review-queue"],
    queryFn: scanwiseApi.getReviewQueue,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const blocksQuery = useQuery({
    queryKey: ["admin-safety-blocks"],
    queryFn: scanwiseApi.getSafetyBlocks,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const authOrRoleError = [sourcesQuery.error, runsQuery.error, queueQuery.error, blocksQuery.error].find(
    (e): e is ApiError => e instanceof ApiError && (e.status === 401 || e.status === 403),
  );

  const sources = isBackendConfigured ? (sourcesQuery.data?.items ?? []) : SAMPLE_ADMIN_SOURCES;
  const runs = isBackendConfigured ? (runsQuery.data?.items ?? []) : [];
  const queue = isBackendConfigured ? (queueQuery.data?.items ?? []) : sampleQueue;
  const blocks = isBackendConfigured ? (blocksQuery.data?.items ?? []) : SAMPLE_SAFETY_BLOCKS;

  async function ingest(id: string) {
    if (!isBackendConfigured) {
      toast.error("Backend not connected — ingestion not queued.");
      return;
    }
    setRunning(id);
    try {
      const res = await scanwiseApi.triggerIngestion(id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-sources"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-runs"] }),
      ]);
      toast.success(`Ingestion run ${res.run_id} completed.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not trigger ingestion.");
    } finally {
      setRunning(null);
    }
  }

  async function resolve(id: string, resolution: "approve" | "reject") {
    if (!isBackendConfigured) {
      setSampleQueue((q) => q.map((x) => (x.id === id ? { ...x, status: "resolved" as const } : x)));
      toast.info("Sample review updated for this preview only.");
      return;
    }
    setResolving(id);
    try {
      await scanwiseApi.resolveReviewItem(id, resolution, "");
      await queryClient.invalidateQueries({ queryKey: ["admin-review-queue"] });
      toast.success(`Item ${resolution}d.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not resolve review item.");
    } finally {
      setResolving(null);
    }
  }

  return (
    <AppShell
      samplePreview={!isBackendConfigured}
      title="Admin Console"
      subtitle={isBackendConfigured ? "Admin and reviewer roles only" : "Admin and reviewer roles only · preview data"}
    >
      {authOrRoleError && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <span>
            {authOrRoleError.status === 401
              ? "Sign in with a reviewer or admin account to access the Admin Console."
              : authOrRoleError.message}
          </span>
          {authOrRoleError.status === 401 && (
            <Button asChild size="sm" variant="outline">
              <Link to="/login">Sign in</Link>
            </Button>
          )}
        </div>
      )}

      <div className="mb-5 flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <Button
            variant="plain"
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium ${tab === t ? "bg-primary text-primary-foreground" : "border border-border bg-card text-muted-foreground"}`}
          >
            {t}
          </Button>
        ))}
      </div>

      {tab === "Sources" && (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Schedule</th>
                <th className="px-4 py-3 font-medium">Last run</th>
                <th className="px-4 py-3 font-medium">Records</th>
                <th className="px-5 py-3 text-right font-medium">Ingest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sources.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3">
                    <p className="font-medium">{s.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{s.adapter}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{s.schedule}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${s.lastStatus === "success" ? "bg-verified text-verified-foreground" : "bg-destructive/10 text-destructive"}`}>
                      {s.lastStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{s.recordsCount.toLocaleString("en-IN")}</td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      variant="plain"
                      type="button"
                      disabled={running === s.id}
                      onClick={() => ingest(s.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      {running === s.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />} Run
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "Ingestion runs" && (
        <div className="overflow-x-auto border-y border-border">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="p-3">Source</th>
                <th className="p-3">Finished</th>
                <th className="p-3">Result</th>
                <th className="p-3">Records</th>
              </tr>
            </thead>
            <tbody>
              {(isBackendConfigured ? runs : SAMPLE_ADMIN_SOURCES.map((s) => ({
                id: s.id,
                sourceName: s.name,
                finishedAt: s.lastRunAt,
                status: s.lastStatus,
                recordsProcessed: s.recordsCount,
              }))).map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="p-3">{r.sourceName}</td>
                  <td className="p-3 font-mono text-xs">{r.finishedAt ?? "—"}</td>
                  <td className="p-3">{r.status}</td>
                  <td className="p-3 font-mono text-xs">{r.recordsProcessed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "Review queue" && (
        <div className="space-y-3">
          {queue.map((q) => (
            <div key={q.id} className="rounded-lg border border-border bg-card p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">{q.reason}</span>
                <CategoryBadge category={q.category} />
                <span className="text-xs text-muted-foreground">{q.status}</span>
              </div>
              <p className="mt-2 font-medium">{q.productLabel}</p>
              <p className="text-sm text-muted-foreground">{q.summary}</p>
              {q.status === "pending" && (
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="plain"
                    type="button"
                    disabled={resolving === q.id}
                    onClick={() => resolve(q.id, "approve")}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                  >
                    Approve
                  </Button>
                  <Button
                    variant="plain"
                    type="button"
                    disabled={resolving === q.id}
                    onClick={() => resolve(q.id, "reject")}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium"
                  >
                    Reject
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "Safety blocks" && (
        <div className="space-y-3">
          {blocks.map((b) => (
            <div key={b.id} className="rounded-lg border border-destructive/20 bg-card p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-destructive">{b.ruleTriggered}</span>
                <CategoryBadge category={b.category} />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{b.reason}</p>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                {b.reportId} · {b.createdAt}
              </p>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
