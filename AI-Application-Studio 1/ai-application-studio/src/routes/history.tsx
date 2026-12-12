import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { CategoryBadge } from "@/components/VerificationBadge";
import { ApiError, isBackendConfigured, scanwiseApi, setStoredToken } from "@/lib/api/client";
import type { ScanRecord } from "@/lib/api/types";
import { SAMPLE_CONSENTS, SAMPLE_REMINDERS, SAMPLE_SCANS, SAMPLE_USER } from "@/lib/sample-data";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "History & Alerts — ScanWise AI" },
      { property: "og:title", content: "History & Alerts — ScanWise AI" },
      { property: "og:description", content: "Scan history, expiry reminders, allergen profile and privacy controls." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Scan history, expiry reminders, allergen profile and privacy controls." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [sampleScans, setSampleScans] = useState(SAMPLE_SCANS);
  const [sampleReminders, setSampleReminders] = useState(SAMPLE_REMINDERS);
  const [sampleAllergens, setSampleAllergens] = useState(SAMPLE_USER.declaredAllergens);
  const [extraPages, setExtraPages] = useState<ScanRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);

  const [search, setSearch] = useState("");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [avoid, setAvoid] = useState(isBackendConfigured ? "" : SAMPLE_USER.avoidList.join(", "));
  const [newAllergen, setNewAllergen] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: scanwiseApi.getMe,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const historyQuery = useQuery({
    queryKey: ["history"],
    queryFn: () => scanwiseApi.getHistory(),
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const remindersQuery = useQuery({
    queryKey: ["reminders"],
    queryFn: scanwiseApi.getReminders,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const consentsQuery = useQuery({
    queryKey: ["consents"],
    queryFn: scanwiseApi.getConsents,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  useEffect(() => {
    if (meQuery.data) {
      setAvoid(meQuery.data.avoidList.join(", "));
    }
  }, [meQuery.data]);

  useEffect(() => {
    if (historyQuery.data) {
      setNextCursor(historyQuery.data.next_cursor);
      setExtraPages([]);
    }
  }, [historyQuery.data]);

  const isAuthError =
    isBackendConfigured &&
    ((historyQuery.error instanceof ApiError && historyQuery.error.status === 401) ||
      (meQuery.error instanceof ApiError && meQuery.error.status === 401));

  const scans = isBackendConfigured ? [...(historyQuery.data?.items ?? []), ...extraPages] : sampleScans;
  const reminders = isBackendConfigured ? (remindersQuery.data?.items ?? []) : sampleReminders;
  const allergens = isBackendConfigured ? (meQuery.data?.declaredAllergens ?? []) : sampleAllergens;
  const consents = isBackendConfigured ? (consentsQuery.data ?? []) : SAMPLE_CONSENTS;

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await scanwiseApi.getHistory(nextCursor);
      setExtraPages((prev) => [...prev, ...page.items]);
      setNextCursor(page.next_cursor);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load more scans.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function delScan(id: string) {
    if (!window.confirm("Delete this scan, its photos and derived data?")) return;
    if (!isBackendConfigured) {
      setSampleScans((s) => s.filter((x) => x.id !== id));
      toast.info("Sample removed from this preview only. No stored scan was deleted.");
      return;
    }
    setBusyAction(`del:${id}`);
    try {
      await scanwiseApi.deleteScan(id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["history"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["reminders"] }),
      ]);
      toast.success("Scan and derived data deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete scan.");
    } finally {
      setBusyAction(null);
    }
  }

  async function saveNotes(scan: ScanRecord) {
    const next = notesDraft[scan.id];
    if (next === undefined || next === (scan.notes ?? "")) return;
    if (!isBackendConfigured) {
      setSampleScans((items) => items.map((x) => (x.id === scan.id ? { ...x, notes: next } : x)));
      toast.info("Sample note changed for this preview only.");
      return;
    }
    try {
      await scanwiseApi.updateScanNotes(scan.id, next);
      await queryClient.invalidateQueries({ queryKey: ["history"] });
      toast.success("Note saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save note.");
    }
  }

  async function saveAllergens(next: string[]) {
    if (!isBackendConfigured) {
      setSampleAllergens(next);
      toast.info("Sample preferences updated for this preview only.");
      return;
    }
    setBusyAction("allergens");
    try {
      await scanwiseApi.updatePreferences({ declared_allergens: next });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["me"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      toast.success("Allergen profile updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update allergens.");
    } finally {
      setBusyAction(null);
    }
  }

  async function saveAvoidList() {
    if (!isBackendConfigured) {
      toast.info("Sample preferences updated for this preview only.");
      return;
    }
    const items = avoid
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setBusyAction("avoid");
    try {
      await scanwiseApi.updatePreferences({ avoid_list: items });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Avoid list saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save avoid list.");
    } finally {
      setBusyAction(null);
    }
  }

  async function delReminder(id: string) {
    if (!isBackendConfigured) {
      setSampleReminders((x) => x.filter((y) => y.id !== id));
      toast.info("Sample reminder removed from this preview only.");
      return;
    }
    try {
      await scanwiseApi.deleteReminder(id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["reminders"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      toast.success("Reminder cancelled.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not cancel reminder.");
    }
  }

  async function revokeConsent(id: string) {
    if (!isBackendConfigured) {
      toast.info("Consent revocation requires a connected account.");
      return;
    }
    try {
      await scanwiseApi.revokeConsent(id);
      await queryClient.invalidateQueries({ queryKey: ["consents"] });
      toast.success("Consent revoked.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not revoke consent.");
    }
  }

  async function handleDeleteAccount() {
    if (!window.confirm("Delete your account and all data?")) return;
    try {
      await scanwiseApi.deleteAccount();
      setStoredToken(null);
      queryClient.clear();
      toast.success("Account and all stored data deleted.");
      navigate({ to: "/login" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Account deletion failed.");
    }
  }

  return (
    <AppShell
      samplePreview={!isBackendConfigured}
      title="History & Alerts"
      subtitle="Your scans, reminders, allergen profile and consents"
    >
      {isAuthError && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-5">
          <div>
            <p className="text-sm font-semibold">Sign in to manage your scan history and privacy settings</p>
            <p className="text-xs text-muted-foreground">History, reminders, allergens, and DPDP consents are private to your account.</p>
          </div>
          <Button asChild size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      )}

      {isBackendConfigured && historyQuery.isLoading && (
        <div role="status" className="mb-5 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading scan history…
        </div>
      )}

      <label className="mb-5 block text-sm font-medium">
        Search scan history
        <input
          aria-label="Search scan history"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Brand or product"
          className="mt-2 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm"
        />
      </label>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-5 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Scanned</th>
              <th className="px-4 py-3 font-medium">Notes</th>
              <th className="px-5 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {scans.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">
                  No scans yet.
                </td>
              </tr>
            )}
            {scans
              .filter((s) => `${s.brand} ${s.productName}`.toLowerCase().includes(search.toLowerCase()))
              .map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3 font-medium">
                    {s.brand} {s.productName}
                  </td>
                  <td className="px-4 py-3">
                    <CategoryBadge category={s.category} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{s.createdAt.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    <input
                      aria-label={`Notes for ${s.brand}`}
                      value={notesDraft[s.id] ?? s.notes ?? ""}
                      onChange={(e) => setNotesDraft((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      onBlur={() => saveNotes(s)}
                      className="rounded-md border border-input bg-background px-2 py-1"
                    />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex items-center justify-end gap-3">
                      {s.reportId && (
                        <Link
                          to="/report/$id"
                          params={{ id: s.reportId }}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Report
                        </Link>
                      )}
                      <Button
                        variant="plain"
                        type="button"
                        aria-label="Delete scan"
                        disabled={busyAction === `del:${s.id}`}
                        onClick={() => delScan(s.id)}
                        className="rounded p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {isBackendConfigured && nextCursor && (
        <div className="mt-4 flex justify-center">
          <Button variant="outline" size="sm" onClick={loadMore} disabled={loadingMore}>
            {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Load more scans
          </Button>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Expiry reminders</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {reminders.length === 0 && (
              <li className="text-xs text-muted-foreground">No active expiry reminders.</li>
            )}
            {reminders.map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.productName}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {r.expiryDate} · {r.remindDaysBefore} days before
                  </p>
                </div>
                <Button
                  variant="plain"
                  type="button"
                  aria-label="Cancel reminder"
                  onClick={() => delReminder(r.id)}
                  className="rounded p-1 text-muted-foreground hover:text-destructive"
                >
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Declared allergens</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {allergens.map((a) => (
              <span
                key={a}
                className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
              >
                {a}
                <Button
                  variant="plain"
                  type="button"
                  disabled={busyAction === "allergens"}
                  aria-label={`Remove ${a}`}
                  onClick={() => saveAllergens(allergens.filter((x) => x !== a))}
                >
                  <X className="h-3 w-3" />
                </Button>
              </span>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = newAllergen.trim();
              if (v && !allergens.includes(v)) saveAllergens([...allergens, v]);
              setNewAllergen("");
            }}
            className="mt-3 flex gap-2"
          >
            <input
              value={newAllergen}
              onChange={(e) => setNewAllergen(e.target.value)}
              placeholder="Add allergen"
              className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
            <Button
              variant="plain"
              type="submit"
              disabled={busyAction === "allergens"}
              className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
            >
              Add
            </Button>
          </form>
        </section>

        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Privacy & consents</h2>
          <label className="mt-3 block text-xs font-medium">
            Avoid list
            <div className="mt-2 flex gap-2">
              <input
                aria-label="Avoid list"
                value={avoid}
                onChange={(e) => setAvoid(e.target.value)}
                onBlur={saveAvoidList}
                className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
              {isBackendConfigured && (
                <Button type="button" size="sm" variant="outline" onClick={saveAvoidList} disabled={busyAction === "avoid"}>
                  Save
                </Button>
              )}
            </div>
          </label>
          <ul className="mt-3 space-y-2 text-xs">
            {consents.map((c) => (
              <li key={c.id}>
                <p className="font-medium">{c.purpose}</p>
                <p className="text-muted-foreground">
                  {c.policyVersion} · granted {c.grantedAt}
                  {c.revokedAt ? ` · revoked ${c.revokedAt}` : ""}
                </p>
                {!c.revokedAt && (
                  <Button variant="link" size="sm" onClick={() => revokeConsent(c.id)}>
                    Revoke consent
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <Button
            variant="plain"
            type="button"
            onClick={handleDeleteAccount}
            className="mt-4 w-full rounded-lg border border-destructive/40 px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10"
          >
            Delete account & data
          </Button>
        </section>
      </div>
    </AppShell>
  );
}
