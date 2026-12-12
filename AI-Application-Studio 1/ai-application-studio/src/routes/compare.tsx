import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { VerificationBadge } from "@/components/VerificationBadge";
import { ApiError, isBackendConfigured, scanwiseApi } from "@/lib/api/client";
import { SAMPLE_REPORTS } from "@/lib/sample-data";
import { canCompare } from "@/lib/scan-rules";

export const Route = createFileRoute("/compare")({
  head: () => ({
    meta: [
      { title: "Compare Products — ScanWise AI" },
      { property: "og:title", content: "Compare Products — ScanWise AI" },
      { property: "og:description", content: "Normalized side-by-side comparison of 2 to 5 product variants." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Normalized side-by-side comparison of 2 to 5 product variants." },
    ],
  }),
  component: ComparePage,
});

const CRITERIA = ["Energy", "Protein", "Dietary Fibre", "Added Sugars", "Total Fat", "Sodium", "Trans Fat"];

function ComparePage() {
  const sampleAll = Object.values(SAMPLE_REPORTS);
  const [selected, setSelected] = useState<string[]>(isBackendConfigured ? [] : sampleAll.map((r) => r.id));
  const [criteria, setCriteria] = useState<string[]>(["Protein", "Dietary Fibre", "Added Sugars", "Sodium"]);

  const variantsQuery = useQuery({
    queryKey: ["product-variants"],
    queryFn: () => scanwiseApi.searchVariants(),
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  useEffect(() => {
    if (isBackendConfigured && variantsQuery.data?.items && selected.length === 0) {
      setSelected(variantsQuery.data.items.slice(0, 3).map((v) => v.variantId));
    }
  }, [variantsQuery.data, selected.length]);

  const compareQuery = useQuery({
    queryKey: ["compare", selected, criteria],
    queryFn: () => scanwiseApi.compareProducts(selected, criteria),
    enabled: isBackendConfigured && typeof window !== "undefined" && canCompare(selected.length),
    retry: false,
  });

  const isAuthError =
    isBackendConfigured &&
    ((variantsQuery.error instanceof ApiError && variantsQuery.error.status === 401) ||
      (compareQuery.error instanceof ApiError && compareQuery.error.status === 401));

  const selectableProducts = isBackendConfigured
    ? (variantsQuery.data?.items ?? []).map((v) => ({
        id: v.variantId,
        brand: v.brand,
        name: v.name,
        packSize: v.packSize,
      }))
    : sampleAll.map((r) => ({ id: r.id, brand: r.brand, name: r.name, packSize: r.packSize }));

  const chosen = isBackendConfigured
    ? (compareQuery.data?.variants ?? [])
    : sampleAll.filter((r) => selected.includes(r.id));

  function toggle(list: string[], v: string, set: (l: string[]) => void, max?: number) {
    if (list.includes(v)) set(list.filter((x) => x !== v));
    else if (!max || list.length < max) set([...list, v]);
  }

  return (
    <AppShell
      samplePreview={!isBackendConfigured}
      title="Compare"
      subtitle="Deterministic comparison per 100 g · missing fields shown, never estimated"
    >
      {isAuthError && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-5">
          <div>
            <p className="text-sm font-semibold">Sign in to compare products</p>
            <p className="text-xs text-muted-foreground">Product variant search and comparison require an authenticated session.</p>
          </div>
          <Button asChild size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      )}

      {isBackendConfigured && (variantsQuery.isError || compareQuery.isError) && !isAuthError && (
        <div role="alert" className="mb-6 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {(variantsQuery.error ?? compareQuery.error) instanceof Error
            ? ((variantsQuery.error ?? compareQuery.error) as Error).message
            : "Could not load product comparison."}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Products (2–5)</h2>
          {isBackendConfigured && variantsQuery.isLoading ? (
            <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading variants…
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {selectableProducts.map((r) => (
                <label key={r.id} className="flex items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    className="accent-primary"
                    checked={selected.includes(r.id)}
                    onChange={() => toggle(selected, r.id, setSelected, 5)}
                  />
                  {r.brand} {r.name} <span className="text-xs text-muted-foreground">({r.packSize})</span>
                </label>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Criteria</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {CRITERIA.map((c) => (
              <Button
                variant="plain"
                key={c}
                type="button"
                onClick={() => toggle(criteria, c, setCriteria)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${criteria.includes(c) ? "border-primary bg-secondary text-secondary-foreground" : "border-border text-muted-foreground"}`}
              >
                {c}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {!canCompare(selected.length) ? (
        <p className="mt-6 rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Select at least two products to compare.
        </p>
      ) : isBackendConfigured && compareQuery.isLoading ? (
        <div role="status" className="mt-6 flex items-center justify-center gap-2 rounded-lg border border-border bg-card p-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" /> Calculating normalized comparison…
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Per 100 g</th>
                {chosen.map((r) => (
                  <th key={r.variantId || r.id} className="px-4 py-3 font-medium">
                    {r.brand} {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {criteria.map((c) => (
                <tr key={c}>
                  <td className="px-5 py-3 font-medium">{c}</td>
                  {chosen.map((r) => {
                    const row = r.nutrition.find((n) => n.nutrient === c);
                    return (
                      <td key={r.variantId || r.id} className="px-4 py-3">
                        {row && row.per100g !== null ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono">
                              {row.per100g} {row.unit}
                            </span>
                            <VerificationBadge status={row.status} />
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">Missing</span>
                            <VerificationBadge status="unknown" />
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
