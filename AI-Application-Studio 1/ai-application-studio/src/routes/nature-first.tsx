import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Leaf, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { isBackendConfigured, scanwiseApi } from "@/lib/api/client";
import { SAMPLE_NATURE_FIRST } from "@/lib/sample-data";

export const Route = createFileRoute("/nature-first")({
  head: () => ({
    meta: [
      { title: "NatureFirst — ScanWise AI" },
      { property: "og:title", content: "NatureFirst — ScanWise AI" },
      { property: "og:description", content: "Whole-food sources for a nutrient, with units and caveats." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Whole-food sources for a nutrient, with units and caveats." },
    ],
  }),
  component: NatureFirstPage,
});

function NatureFirstPage() {
  const sampleNutrients = Object.keys(SAMPLE_NATURE_FIRST);
  const [nutrient, setNutrient] = useState(sampleNutrients[0] ?? "Iron");

  const nutrientsQuery = useQuery({
    queryKey: ["nutrients"],
    queryFn: scanwiseApi.listNutrients,
    enabled: isBackendConfigured && typeof window !== "undefined",
    retry: false,
  });

  const nutrients = isBackendConfigured ? (nutrientsQuery.data ?? []) : sampleNutrients;

  useEffect(() => {
    if (isBackendConfigured && nutrients.length > 0 && !nutrients.includes(nutrient)) {
      setNutrient(nutrients[0]!);
    }
  }, [nutrients, nutrient]);

  const sourcesQuery = useQuery({
    queryKey: ["nutrient-sources", nutrient],
    queryFn: () => scanwiseApi.getNutrientSources(nutrient),
    enabled: isBackendConfigured && typeof window !== "undefined" && Boolean(nutrient),
    retry: false,
  });

  const rows = isBackendConfigured
    ? (sourcesQuery.data?.sources ?? [])
    : [...(SAMPLE_NATURE_FIRST[nutrient] ?? [])].sort((a, b) => b.amountPer100g - a.amountPer100g);

  return (
    <AppShell
      samplePreview={!isBackendConfigured}
      title="NatureFirst"
      subtitle="Food sources from composition tables · informational, not medical advice"
    >
      {isBackendConfigured && (nutrientsQuery.isError || sourcesQuery.isError) && (
        <div role="alert" className="mb-5 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {((nutrientsQuery.error ?? sourcesQuery.error) instanceof Error)
            ? ((nutrientsQuery.error ?? sourcesQuery.error) as Error).message
            : "Could not load NatureFirst nutrient sources."}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {nutrients.map((n) => (
          <Button
            variant="plain"
            key={n}
            type="button"
            onClick={() => setNutrient(n)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium ${n === nutrient ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
          >
            {n}
          </Button>
        ))}
      </div>

      {isBackendConfigured && (nutrientsQuery.isLoading || sourcesQuery.isLoading) ? (
        <div role="status" className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading whole-food sources…
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.foodName} className="rounded-lg border border-border bg-card p-5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold">{r.foodName}</h3>
                  {r.localName && <p className="text-sm text-muted-foreground">{r.localName}</p>}
                </div>
                <span className="shrink-0 font-mono text-lg font-semibold text-primary">
                  {r.amountPer100g} {r.unit}
                  <span className="text-xs text-muted-foreground"> /100 g</span>
                </span>
              </div>
              <p className="mt-3 flex gap-2 text-sm text-muted-foreground">
                <Leaf className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {r.caveat}
              </p>
              <p className="mt-3 font-mono text-xs text-muted-foreground">Source: {r.source}</p>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
