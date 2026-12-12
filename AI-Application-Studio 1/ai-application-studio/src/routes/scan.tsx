import { Button } from "@/components/ui/button";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, Upload, Barcode, Loader2, ScanLine, AlertTriangle, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { VerificationBadge } from "@/components/VerificationBadge";
import { ApiError, isBackendConfigured, scanwiseApi } from "@/lib/api/client";
import type { ExtractedField, CandidateVariant, ScanDetail, ScanState } from "@/lib/api/types";
import { isValidGtin } from "@/lib/scan-rules";

export const Route = createFileRoute("/scan")({
  head: () => ({ meta: [
    { title: "New Scan — ScanWise AI" },
    { name: "description", content: "Capture a product label or barcode and review extracted fields before analysis." },
    { property: "og:title", content: "New Scan — ScanWise AI" },
    { property: "og:description", content: "Camera capture, image upload, variant confirmation and transparent scan states." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: ScanPage,
});
const STEPS: { state: ScanState; label: string }[] = [
  { state: "created", label: "Created" }, { state: "quality_check", label: "Quality" },
  { state: "extracting", label: "Extract" }, { state: "resolving", label: "Match" },
  { state: "needs_confirmation", label: "Confirm" }, { state: "analyzing", label: "Analyze" },
  { state: "complete", label: "Report" },
];
const DEMO_FIELDS: ExtractedField[] = [
  { key: "brand", label: "Brand", value: "True Elements", confidence: 0.98, status: "verified" },
  { key: "name", label: "Product name", value: "Rolled Oats — High Fibre", confidence: 0.96, status: "verified" },
  { key: "pack_size", label: "Pack size", value: "1 kg", confidence: 0.94, status: "verified" },
  { key: "batch", label: "Batch", value: "TE-2611-A4", confidence: 0.82, status: "partially_verified" },
  { key: "expiry", label: "Expiry date", value: "2027-04-15", confidence: 0.79, status: "partially_verified" },
  { key: "ingredients", label: "Ingredients", value: "Wholegrain rolled oats", confidence: 0.92, status: "partially_verified" },
  { key: "warnings", label: "Label warnings", value: "May contain soy", confidence: 0.86, status: "partially_verified" },
];
const DEMO_CANDIDATE: CandidateVariant = { variantId: "var_101", productId: "prd_101", brand: "True Elements", name: "Rolled Oats — High Fibre", packSize: "1 kg", market: "IN", confidence: 0.97, category: "food" };

function ScanPage() {
  const navigate = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"barcode" | "upload" | "camera">("barcode");
  const [barcode, setBarcode] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanId, setScanId] = useState<string | null>(null);
  const [state, setState] = useState<ScanState | null>(null);
  const [fields, setFields] = useState<ExtractedField[]>([]);
  const [candidates, setCandidates] = useState<CandidateVariant[]>([]);
  const [variant, setVariant] = useState("");
  const [sample, setSample] = useState(false);
  const [guidance, setGuidance] = useState("");

  useEffect(() => () => { stream.current?.getTracks().forEach((t) => t.stop()); }, []);
  useEffect(() => { if (!file) { setPreview(null); return; } const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url); }, [file]);
  function stopCamera() { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setCamera(false); }
  function changeMode(next: typeof mode) { stopCamera(); setMode(next); setError(null); }
  async function startCamera() {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      stream.current = media;
      if (video.current) { video.current.srcObject = media; await video.current.play(); }
      setCamera(true);
    } catch { setError("Camera access is unavailable. Choose a label photo instead."); }
  }
  function capture() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas"); canvas.width = v.videoWidth; canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    canvas.toBlob((blob) => { if (blob) { setFile(new File([blob], "label-capture.jpg", { type: "image/jpeg" })); stopCamera(); setMode("upload"); } }, "image/jpeg");
  }
  function applyResult(result: ScanDetail) {
    setState(result.state);
    const detailText = result.quality_gate?.guidance ?? result.detail ?? "";
    setGuidance(detailText);
    if (result.state === "blocked" || result.state === "retake_required" || result.state === "failed") {
      setError(detailText || `Scan ended with state: ${result.state}`);
    }
    if (result.extracted_fields) setFields(result.extracted_fields);
    if (result.candidates) { setCandidates(result.candidates); setVariant(result.candidates[0]?.variantId ?? ""); }
    if (result.state === "complete" && result.report_id) navigate({ to: "/report/$id", params: { id: result.report_id } });
  }
  useEffect(() => {
    if (!scanId || sample || ["needs_confirmation", "complete", "failed", "blocked", "retake_required"].includes(state ?? "")) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try { const result = await scanwiseApi.getScan(scanId); if (!cancelled) applyResult(result); }
      catch (err) { if (!cancelled) { setError(err instanceof Error ? err.message : "Could not retrieve scan progress."); setState("failed"); } }
    }, 2000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [scanId, state, sample]);

  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null); setSample(false); setFields([]); setCandidates([]); setScanId(null);
    if (mode === "barcode" && !isValidGtin(barcode.trim())) { setError("Enter a valid GTIN with a correct check digit (8, 12, 13, or 14 digits)."); return; }
    if (mode !== "barcode" && !file) { setError("Choose or capture a product label photo first."); return; }
    setBusy(true);
    try {
      let mediaKey: string | null = null;
      if (mode !== "barcode" && file) {
        const signed = await scanwiseApi.presignUpload(file.name, file.type);
        const upload = await fetch(signed.upload_url, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
        if (!upload.ok) throw new Error("Photo upload failed. Please retry.");
        mediaKey = signed.media_key;
      }
      const created = await scanwiseApi.createScan(mediaKey ? { media_keys: [mediaKey] } : { barcode: barcode.trim() }, crypto.randomUUID());
      setScanId(created.scan_id);
      if (created.report_id) navigate({ to: "/report/$id", params: { id: created.report_id } });
      else applyResult(await scanwiseApi.getScan(created.scan_id));
    } catch (err) { setState("failed"); setError(err instanceof Error ? err.message : "Scan unavailable. No analysis has been generated."); }
    finally { setBusy(false); }
  }
  async function confirmFields() {
    if (sample || !scanId) return;
    setBusy(true); setError(null);
    try {
      await scanwiseApi.patchExtractions(scanId, Object.fromEntries(fields.map((f) => [f.key, f.value])));
      const result = await scanwiseApi.confirmScan(scanId, variant ? { variant_id: variant } : { manual_entry: Object.fromEntries(fields.map((f) => [f.key, f.value])) });
      if (result.report_id) navigate({ to: "/report/$id", params: { id: result.report_id } });
      else setState("analyzing");
    } catch (err) { setError(err instanceof Error ? err.message : "Confirmation failed. Your corrections were not confirmed."); }
    finally { setBusy(false); }
  }
  function showSample() { setSample(true); setError(null); setScanId(null); setState("needs_confirmation"); setFields(DEMO_FIELDS); setCandidates([DEMO_CANDIDATE]); setVariant(DEMO_CANDIDATE.variantId); }
  return (
    <AppShell samplePreview={!isBackendConfigured} title="New Scan" subtitle="Product label or barcode">
      <ol className="mb-6 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {STEPS.map((s, i) => <li key={s.state} className={`rounded-md border px-2 py-2 text-xs ${state === s.state ? "border-primary bg-secondary text-primary" : "border-border text-muted-foreground"}`}>{i + 1}. {s.label}</li>)}
      </ol>
      {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"><span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</span>{error.toLowerCase().includes("authentication") && <Link to="/login" className="font-medium underline">Sign in</Link>}</div>}
      {guidance && <p className="mb-4 border-l-2 border-primary pl-3 text-sm text-muted-foreground">{guidance}</p>}
      <div className="grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            <Button variant={mode === "barcode" ? "secondary" : "ghost"} onClick={() => changeMode("barcode")}><Barcode />Barcode</Button>
            <Button variant={mode === "upload" ? "secondary" : "ghost"} onClick={() => changeMode("upload")}><Upload />Upload</Button>
            <Button variant={mode === "camera" ? "secondary" : "ghost"} onClick={() => changeMode("camera")}><Camera />Camera</Button>
          </div>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "barcode" && <div><label htmlFor="gtin" className="text-sm font-medium">GTIN / EAN barcode</label><input id="gtin" inputMode="numeric" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="e.g. 4006381333931" className="mt-2 w-full rounded-lg border border-input bg-card px-3 py-3 font-mono text-sm" /></div>}
            {mode === "upload" && <div>
              <input ref={fileInput} aria-label="Upload product label" type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) { setError("Choose JPG, PNG, or WebP."); return; } setFile(f); setError(null); }} />
              <Button type="button" variant="outline" className="h-40 w-full flex-col border-dashed whitespace-normal" onClick={() => fileInput.current?.click()}><Upload /><span>Choose a product label</span><span className="text-xs text-muted-foreground">JPG, PNG or WebP</span></Button>
              {preview && <img src={preview} alt="Selected label photo" className="mt-4 max-h-64 w-full rounded-lg object-contain" />}
              {file && <p className="mt-2 text-xs text-muted-foreground">{file.name} · Quality checks await processing</p>}
            </div>}
            {mode === "camera" && <div><video ref={video} muted playsInline className="aspect-video w-full rounded-lg bg-muted object-cover" /><div className="mt-3 flex gap-2"><Button type="button" variant="outline" onClick={camera ? stopCamera : startCamera}>{camera ? "Stop camera" : "Enable camera"}</Button><Button type="button" disabled={!camera} onClick={capture}><Camera />Capture</Button></div></div>}
            <Button type="submit" disabled={busy} className="w-full">{busy ? <Loader2 className="animate-spin" /> : <ScanLine />}Start scan</Button>
          </form>
          {!isBackendConfigured && (
            <div className="mt-6 border-t border-border pt-5"><Button variant="outline" onClick={showSample}>Preview sample extraction</Button><p className="mt-3 text-xs text-muted-foreground">Food is the first supported category. Medicine analysis remains disabled pending expert review.</p></div>
          )}
          {isBackendConfigured && (
            <p className="mt-6 border-t border-border pt-5 text-xs text-muted-foreground">Food is the first supported category. Medicine analysis remains disabled pending expert review.</p>
          )}
        </section>
        <section className="lg:col-span-7">
          <h2 className="text-lg font-semibold">Review product details</h2>
          {fields.length === 0 ? <div className="mt-5 flex min-h-72 flex-col items-center justify-center border-y border-border text-center"><ScanLine className="h-8 w-8 text-muted-foreground" /><p className="mt-3 text-sm text-muted-foreground">No extracted fields yet.</p><p className="mt-1 text-xs text-muted-foreground">Your label’s details will appear here after processing.</p></div> : <>
            {sample && <p className="mt-2 text-xs text-partial-foreground">Sample extraction only. Edits are not saved or analyzed.</p>}
            <div className="mt-5 space-y-4">{fields.map((f) => <div key={f.key} className="grid gap-2 sm:grid-cols-[120px_minmax(0,1fr)_auto]"><label htmlFor={`f-${f.key}`} className="self-center text-sm text-muted-foreground">{f.label}</label><input id={`f-${f.key}`} value={f.value} onChange={(e) => setFields((fs) => fs.map((x) => x.key === f.key ? { ...x, value: e.target.value, status: "user_entered", userCorrected: true } : x))} className="min-w-0 rounded-lg border border-input bg-card px-3 py-2 text-sm" /><div className="self-center"><VerificationBadge status={f.status} /></div></div>)}</div>
            <h3 className="mt-6 text-sm font-semibold">Candidate variants</h3><div className="mt-3 space-y-3">{candidates.slice(0, 3).map((c) => <label key={c.variantId} className="flex items-start gap-3 border-b border-border pb-3 text-sm"><input type="radio" name="variant" checked={variant === c.variantId} onChange={() => setVariant(c.variantId)} className="mt-1 accent-primary" /><span className="min-w-0 flex-1">{c.brand} {c.name}<span className="block text-xs text-muted-foreground">{c.packSize} · {c.market} · {Math.round(c.confidence * 100)}% confidence</span></span></label>)}</div>
            <div className="mt-5 flex flex-wrap gap-3">{sample ? <Button asChild><Link to="/report/$id" params={{ id: "rpt_101" }}>Open sample report</Link></Button> : <Button onClick={confirmFields} disabled={busy || state !== "needs_confirmation"}>{busy && <Loader2 className="animate-spin" />}Confirm details</Button>}<Button variant="outline" onClick={() => { if (sample) setFields(DEMO_FIELDS); }} disabled={!sample}><RefreshCw />Reset sample</Button></div>
          </>}
        </section>
      </div>
    </AppShell>
  );
}
