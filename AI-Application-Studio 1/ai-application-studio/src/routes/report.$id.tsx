import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { reportQuery, isReservedSampleReportId } from "@/lib/report-query";
import { ReportActions } from "@/components/ReportActions";
import { AlertTriangle, BookOpen, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { CategoryBadge, VerificationBadge } from "@/components/VerificationBadge";
import { scanwiseApi } from "@/lib/api/client";
import type { SupportedLocale } from "@/lib/api/types";

export const Route = createFileRoute("/report/$id")({
  ssr: false,
  loader: ({ params, context }) => context.queryClient.ensureQueryData(reportQuery(params.id)),
  pendingComponent: () => <AppShell title="Loading report"><p role="status" className="text-muted-foreground">Retrieving product evidence…</p></AppShell>,
  errorComponent: () => <AppShell title="Report unavailable"><p role="alert" className="text-destructive">Could not retrieve this report. No substitute report is shown.</p><Button asChild variant="outline" className="mt-4"><Link to="/history">Back to history</Link></Button></AppShell>,
  notFoundComponent: () => <AppShell title="Report not found"><Link to="/history">Back to history</Link></AppShell>,
  head: () => ({
    meta: [
      { title: "Product Report — ScanWise AI" }, { property: "og:title", content: "Product Report — ScanWise AI" }, { property: "og:description", content: "Cited product report with per-field verification status." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Cited product report with per-field verification status." },
    ],
  }),
  component: ReportPage,
});

function ReportPage() {
  const { id } = Route.useParams();
  const { data: loadedReport } = useSuspenseQuery(reportQuery(id));
  const [translated, setTranslated] = useState<typeof loadedReport | null>(null);
  const report = translated ?? loadedReport;
  const sample = isReservedSampleReportId(id);
  const [basis, setBasis] = useState<"per100g" | "perServing">("per100g");
  const [busy, setBusy] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [assistantNote, setAssistantNote] = useState<string | null>(null);
  const [assistantBlocked, setAssistantBlocked] = useState(false);
  const [proposedAction, setProposedAction] = useState<{ id: string; summary: string; type: string } | null>(null);

  if (!report) {
    return (
      <AppShell title="Report not found">
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">This report does not exist or was deleted.</p>
          <Link to="/history" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">Back to history</Link>
        </div>
      </AppShell>
    );
  }

  async function run(label: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(label);
    try {
      await fn();
      toast.success(ok);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not complete request.");
    } finally {
      setBusy(null);
    }
  }

  async function ask() {
    if (!question.trim() || !report) return;
    if (sample) { setAssistantNote("Assistant is unavailable for a sample report. No AI answer has been generated."); return; }
    setBusy("ask");
    setAssistantNote(null);
    setAssistantBlocked(false);
    setProposedAction(null);
    try {
      const res = await scanwiseApi.sendAssistantMessage({ report_id: report.id, message: question });
      setAssistantNote(res.reply);
      setAssistantBlocked(Boolean(res.blocked));
      setProposedAction(res.proposed_action ?? null);
    } catch (err) {
      setAssistantNote(err instanceof Error ? err.message : "Assistant request failed.");
    } finally {
      setBusy(null);
    }
  }

  async function confirmProposedAction() {
    if (!proposedAction) return;
    setBusy("confirm_action");
    try {
      await scanwiseApi.confirmAssistantAction(proposedAction.id);
      toast.success("Action confirmed.");
      setProposedAction(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not confirm action.");
    } finally {
      setBusy(null);
    }
  }

  const citeMap = Object.fromEntries(report.citations.map((c, i) => [c.id, i + 1]));

  return (
    <AppShell
      samplePreview={sample}
      title={`${report.brand} ${report.name}`}
      subtitle={`${report.packSize} · Serving ${report.servingSize} · GTIN ${report.barcode ?? "—"}${sample ? " · Preview data" : ""}`}
      actions={
        <select
          aria-label="Report language"
          value={report.locale}
          onChange={(e) => { const language = e.target.value as SupportedLocale; if (sample) { toast.info("Translations require a real report and connected backend."); return; } run("translate", async () => { setTranslated(await scanwiseApi.translateReport(report.id, language)); }, "Report translated."); }}
          className="rounded-lg border border-input bg-card px-2.5 py-2 text-xs"
        >
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
          <option value="mr">मराठी</option>
        </select>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <CategoryBadge category={report.category} />
        <span className="text-xs text-muted-foreground">Identity:</span>
        <VerificationBadge status={report.identityStatus} />
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${report.safetyStatus === "approved" ? "bg-verified text-verified-foreground" : "bg-partial text-partial-foreground"}`}>
          <ShieldCheck className="h-3.5 w-3.5" /> Safety: {report.safetyStatus}
        </span>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-8">
          {report.allergenCheck.potentialMatches.length > 0 && (
            <div className="rounded-lg border border-partial-foreground/20 bg-partial p-5 text-partial-foreground">
              <div className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4" /> Potential allergen matches</div>
              <ul className="mt-2 space-y-1.5 text-sm">
                {report.allergenCheck.potentialMatches.map((m) => (
                  <li key={m.allergen}><strong>{m.allergen}</strong> — “{m.matchedTerm}”. {m.note}</li>
                ))}
              </ul>
              <p className="mt-3 text-xs opacity-80">{report.allergenCheck.disclaimer}</p>
            </div>
          )}

          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="text-base font-semibold">Summary</h2>
            <div className="mt-3 space-y-4">
              {report.sections.map((s) => (
                <div key={s.id} className="border-l-2 border-primary/40 pl-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{s.title}</h3>
                    <VerificationBadge status={s.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {s.summary}{" "}
                    {s.citationIds.map((c) => <sup key={c} className="font-mono text-primary">[{citeMap[c]}]</sup>)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
              <h2 className="text-base font-semibold">Nutrition</h2>
              <div className="grid max-w-full grid-cols-2 rounded-lg bg-muted p-1 text-xs font-medium">
                {(["per100g", "perServing"] as const).map((b) => (
                  <Button variant="plain" key={b} type="button" onClick={() => setBasis(b)} className={`rounded-md px-3 py-1.5 ${basis === b ? "bg-card shadow-2xs" : "text-muted-foreground"}`}>
                    {b === "per100g" ? "Per 100 g" : `Per serving (${report.servingSize})`}
                  </Button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr><th className="px-5 py-2.5 font-medium">Nutrient</th><th className="px-4 py-2.5 font-medium">Amount</th><th className="px-4 py-2.5 font-medium">%DV (serving)</th><th className="px-5 py-2.5 font-medium">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report.nutrition.map((n) => {
                    const v = n[basis];
                    return (
                      <tr key={n.nutrient}>
                        <td className="px-5 py-2.5">{n.nutrient}</td>
                        <td className="px-4 py-2.5 font-mono">{v === null ? <span className="text-muted-foreground">Data unavailable</span> : `${v} ${n.unit}`}</td>
                        <td className="px-4 py-2.5 font-mono text-xs">{n.dailyValuePct == null ? "—" : `${n.dailyValuePct}%`}</td>
                        <td className="px-5 py-2.5"><VerificationBadge status={n.status} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-lg border border-border bg-card p-5">
            <div className="flex items-center gap-2"><h2 className="text-base font-semibold">Ingredients</h2><VerificationBadge status={report.ingredients.status} /></div>
            <p className="mt-2 text-sm text-muted-foreground">{report.ingredients.text}</p>
          </section>

          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="text-base font-semibold">Ask a follow-up</h2>
            <p className="text-xs text-muted-foreground">Answers come only from your backend assistant. Dosing, diagnosis and emergency questions are handled by safety rules.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input aria-label="Follow-up question" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. How does this compare to the 500 g pack?" className="flex-1 rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
              <Button variant="plain" type="button" onClick={ask} disabled={busy === "ask"} className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                {busy === "ask" && <Loader2 className="h-4 w-4 animate-spin" />} Ask
              </Button>
            </div>
            {assistantNote && (
              <div className={`mt-3 rounded-lg p-3 text-sm ${assistantBlocked ? "border border-destructive/30 bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}>
                <p>{assistantNote}</p>
                {proposedAction && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                    <span className="text-xs font-medium text-foreground">{proposedAction.summary}</span>
                    <Button size="sm" onClick={confirmProposedAction} disabled={busy === "confirm_action"}>
                      {busy === "confirm_action" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Confirm action
                    </Button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-6 lg:col-span-4">
          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><BookOpen className="h-4 w-4 text-primary" /> Citations</h2>
            <ol className="mt-3 space-y-3 text-xs">
              {report.citations.map((c, i) => (
                <li key={c.id}>
                  <span className="font-mono text-primary">[{i + 1}]</span> <span className="font-medium">{c.sourceName}</span>
                  <p className="text-muted-foreground">{c.section} · version {c.versionDate}</p>
                </li>
              ))}
            </ol>
          </section>
          <section className="rounded-lg border border-border bg-card p-5 text-xs">
            <h2 className="text-sm font-semibold">Audit trail</h2>
            <dl className="mt-3 space-y-1.5 break-words font-mono text-muted-foreground">
              <div>model: {report.modelVersion}</div>
              <div>prompt: {report.promptVersion}</div>
              <div>evidence: {report.evidenceVersion}</div>
              <div>generated: {report.generatedAt}</div>
            </dl>
          </section>
          <div className="flex flex-col gap-2">
            <ReportActions reportId={report.id} scanId={report.scanId} sample={sample} />
            <Link to="/compare" className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Compare with others</Link>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}