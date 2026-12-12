import { useState } from "react";
import { Bell, Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { scanwiseApi } from "@/lib/api/client";
import { canCreateReminder } from "@/lib/scan-rules";

export function ReportActions({ reportId, scanId, sample }: { reportId: string; scanId: string; sample: boolean }) {
  const [panel, setPanel] = useState<"reminder" | "feedback" | null>(null);
  const [date, setDate] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [days, setDays] = useState(7);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    setError("");
    if (sample) { setError("This is a sample report. Nothing will be submitted or scheduled."); return; }
    if (panel === "reminder" && !canCreateReminder(date, confirmed)) { setError("Confirm the expiry date printed on your product first."); return; }
    if (panel === "feedback" && !details.trim()) { setError("Describe the field or claim that needs review."); return; }
    setBusy(true);
    try {
      if (panel === "reminder") await scanwiseApi.createReminder(scanId, date, days);
      else await scanwiseApi.submitReportFeedback(reportId, "incorrect_field", details);
      toast.success(panel === "reminder" ? "Reminder scheduled." : "Feedback sent for review."); setPanel(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save. Please retry."); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="outline" onClick={() => { setPanel("reminder"); setError(""); }}><Bell />Set expiry reminder</Button>
    <Button variant="outline" onClick={() => { setPanel("feedback"); setError(""); }}><Flag />Report an error</Button>
    <Dialog open={panel !== null} onOpenChange={(open) => { if (!open) setPanel(null); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{panel === "reminder" ? "Expiry reminder" : "Report an error"}</DialogTitle><DialogDescription>{panel === "reminder" ? "Only a date you confirm can be used for a reminder." : "Tell us which information needs review."}</DialogDescription></DialogHeader>
        {panel === "reminder" ? <div className="space-y-4">
          <label className="block text-sm font-medium">Expiry date<input aria-label="Expiry date" type="date" value={date} onChange={(e) => { setDate(e.target.value); setConfirmed(false); }} className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2" /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="accent-primary" />I confirm this date is printed on the product.</label>
          <label className="block text-sm">Remind me before expiry<select aria-label="Reminder lead time" value={days} onChange={(e) => setDays(Number(e.target.value))} className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2"><option value={1}>1 day</option><option value={7}>7 days</option><option value={14}>14 days</option></select></label>
        </div> : <textarea aria-label="Error details" value={details} onChange={(e) => setDetails(e.target.value)} rows={4} placeholder="Which field is incorrect?" className="rounded-lg border border-input bg-background p-3 text-sm" />}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button onClick={submit} disabled={busy || (panel === "reminder" && !canCreateReminder(date, confirmed))}>{busy && <Loader2 className="animate-spin" />}{panel === "reminder" ? "Confirm reminder" : "Submit feedback"}</Button>
      </DialogContent>
    </Dialog>
  </>;
}