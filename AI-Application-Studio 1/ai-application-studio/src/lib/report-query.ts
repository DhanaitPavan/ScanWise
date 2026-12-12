import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { isBackendConfigured, scanwiseApi } from "@/lib/api/client";
import { SAMPLE_REPORTS } from "@/lib/sample-data";

export function isReservedSampleReportId(id: string): boolean {
  return id === "rpt_101" || id === "rpt_102" || id === "rpt_103";
}

export function reportQuery(id: string) {
  return queryOptions({
    queryKey: ["report", id],
    queryFn: async () => {
      if (isReservedSampleReportId(id)) {
        const sample = SAMPLE_REPORTS[id];
        if (!sample) throw notFound();
        return sample;
      }
      if (!isBackendConfigured) {
        throw notFound();
      }
      return scanwiseApi.getReport(id);
    },
    retry: false,
  });
}
