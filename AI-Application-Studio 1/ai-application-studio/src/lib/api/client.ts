import type {
  AdminSource,
  CandidateVariant,
  ConsentRecord,
  DashboardSummary,
  ExpiryReminder,
  IngestionRun,
  NutrientSourceRow,
  ProblemDetails,
  ProductReport,
  ReviewQueueItem,
  SafetyBlockItem,
  ScanRecord,
  ScanDetail,
  SupportedLocale,
  UserProfile,
} from "./types";

const BASE_URL = (import.meta.env["VITE_API_BASE_URL"] as string | undefined)?.replace(/\/$/, "") ?? "";
let accessToken: string | null = null;
export const isBackendConfigured = Boolean(BASE_URL);

export class ApiError extends Error {
  status: number;
  code: string | undefined;
  problem: ProblemDetails;

  constructor(problem: ProblemDetails) {
    super(problem.detail ?? problem.title);
    this.name = "ApiError";
    this.status = problem.status;
    this.code = problem.code;
    this.problem = problem;
  }
}

export function getStoredToken(): string | null {
  return accessToken;
}

export function setStoredToken(token: string | null): void {
  accessToken = token;
}

export function getApiBaseUrl(): string {
  return BASE_URL || "Not connected";
}

async function executeFetch(
  path: string,
  options: RequestInit & { idempotencyKey?: string },
): Promise<Response> {
  const { idempotencyKey, headers, ...rest } = options;
  const token = getStoredToken();
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has("Content-Type") && rest.body && !(rest.body instanceof FormData)) {
    reqHeaders.set("Content-Type", "application/json");
  }
  if (token) reqHeaders.set("Authorization", `Bearer ${token}`);
  if (idempotencyKey) reqHeaders.set("Idempotency-Key", idempotencyKey);

  return fetch(`${BASE_URL}${path}`, { ...rest, credentials: "include", headers: reqHeaders });
}

async function request<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string } = {},
): Promise<T> {
  if (!BASE_URL) throw new ApiError({ title: "FastAPI is not connected", status: 503, code: "BACKEND_NOT_CONFIGURED" });

  let res = await executeFetch(path, options);

  if (res.status === 401 && !path.startsWith("/auth/")) {
    const refreshRes = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (refreshRes.ok) {
      const refreshed = (await refreshRes.json()) as { access_token?: string };
      if (refreshed.access_token) {
        setStoredToken(refreshed.access_token);
        res = await executeFetch(path, options);
      }
    } else {
      setStoredToken(null);
    }
  }

  if (!res.ok) {
    let problem: ProblemDetails = { title: res.statusText || "Request failed", status: res.status };
    try {
      const body = (await res.json()) as Partial<ProblemDetails>;
      problem = {
        title: body.title ?? problem.title,
        status: body.status ?? res.status,
        ...(body.detail ? { detail: body.detail } : {}),
        ...(body.code ? { code: body.code } : {}),
      };
    } catch {
      // non-JSON error response
    }
    throw new ApiError(problem);
  }

  if (res.status === 204 || res.headers.get("content-length") === "0") return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export const scanwiseApi = {
  // Authentication
  register: (payload: {
    name: string;
    email: string;
    password: string;
    locale: SupportedLocale;
    consent: boolean;
  }) =>
    request<{ user_id: string; email: string; requiresConfirmation: boolean }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ access_token: string; refresh_token: string; token_type: string; expires_in: number }>(
      "/auth/login",
      { method: "POST", body: JSON.stringify(payload) },
    ),
  sendOtp: (phone: string) =>
    request<{ status: string }>("/auth/otp/send", {
      method: "POST",
      body: JSON.stringify({ phone }),
    }),
  verifyOtp: (phone: string, otp: string) =>
    request<{ access_token: string; refresh_token: string; token_type: string; expires_in: number }>(
      "/auth/otp/verify",
      { method: "POST", body: JSON.stringify({ phone, otp }) },
    ),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  refreshSession: () =>
    request<{ access_token: string; refresh_token: string; token_type: string; expires_in: number }>(
      "/auth/refresh",
      { method: "POST" },
    ),

  // Account & preferences
  getMe: () => request<UserProfile>("/users/me"),
  getDashboard: () => request<DashboardSummary>("/users/me/dashboard"),
  updatePreferences: (payload: {
    language?: SupportedLocale;
    declared_allergens?: string[];
    avoid_list?: string[];
  }) => request<UserProfile>("/users/me/preferences", { method: "PATCH", body: JSON.stringify(payload) }),
  getHistory: (cursor?: string) =>
    request<{ items: ScanRecord[]; next_cursor?: string }>(
      `/users/me/history${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    ),
  getConsents: () => request<ConsentRecord[]>("/users/me/consents"),
  revokeConsent: (consentId: string) =>
    request<ConsentRecord>(`/users/me/consents/${consentId}/revoke`, { method: "POST" }),
  deleteAccount: () => request<void>("/users/me", { method: "DELETE" }),

  // Scans
  presignUpload: (filename: string, contentType: string) =>
    request<{ upload_url: string; media_key: string }>("/uploads/presign", {
      method: "POST",
      body: JSON.stringify({ filename, content_type: contentType }),
    }),
  createScan: (payload: { barcode?: string; media_keys?: string[] }, idempotencyKey: string) =>
    request<{ scan_id: string; state: string; report_id?: string }>("/scans", {
      method: "POST",
      body: JSON.stringify(payload),
      idempotencyKey,
    }),
  getScan: (scanId: string) => request<ScanDetail>(`/scans/${scanId}`),
  patchExtractions: (scanId: string, fields: Record<string, string>) =>
    request<ScanRecord>(`/scans/${scanId}/extractions`, {
      method: "PATCH",
      body: JSON.stringify({ fields }),
    }),
  confirmScan: (scanId: string, payload: { variant_id?: string; manual_entry?: Record<string, string> }) =>
    request<{ scan_id: string; report_id: string }>(`/scans/${scanId}/confirm`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateScanNotes: (scanId: string, notes: string) =>
    request<ScanRecord>(`/scans/${scanId}`, {
      method: "PATCH",
      body: JSON.stringify({ notes }),
    }),
  deleteScan: (scanId: string) => request<void>(`/scans/${scanId}`, { method: "DELETE" }),

  // Reports & comparison
  getReport: (reportId: string) => request<ProductReport>(`/reports/${reportId}`),
  translateReport: (reportId: string, targetLanguage: SupportedLocale) =>
    request<ProductReport>(`/reports/${reportId}/translate`, {
      method: "POST",
      body: JSON.stringify({ language: targetLanguage }),
    }),
  submitReportFeedback: (reportId: string, reason: string, details: string) =>
    request<{ review_id: string }>(`/reports/${reportId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ reason, details }),
    }),
  searchVariants: (q?: string) =>
    request<{ items: CandidateVariant[] }>(`/products/variants${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  compareProducts: (variantIds: string[], criteria: string[]) =>
    request<{ variants: ProductReport[]; missing_fields: Record<string, string[]> }>("/products/compare", {
      method: "POST",
      body: JSON.stringify({ variant_ids: variantIds, criteria }),
    }),

  // NatureFirst
  listNutrients: () => request<string[]>("/nutrients"),
  getNutrientSources: (nutrient: string, dietaryFilter?: string) =>
    request<{ nutrient: string; sources: NutrientSourceRow[] }>("/nutrients/sources", {
      method: "POST",
      body: JSON.stringify({ nutrient, dietary_filter: dietaryFilter }),
    }),

  // Assistant & reminders
  sendAssistantMessage: (payload: { report_id: string; message: string }) =>
    request<{
      reply: string;
      blocked?: boolean;
      emergency?: boolean;
      proposed_action?: { id: string; summary: string; type: string };
    }>("/assistant/messages", { method: "POST", body: JSON.stringify(payload) }),
  confirmAssistantAction: (actionId: string) =>
    request<{ status: string }>(`/assistant/actions/${actionId}/confirm`, { method: "POST" }),
  createReminder: (scanId: string, expiryDate: string, remindDaysBefore: number) =>
    request<ExpiryReminder>(`/scans/${scanId}/reminders`, {
      method: "POST",
      body: JSON.stringify({ expiry_date: expiryDate, remind_days_before: remindDaysBefore }),
    }),
  getReminders: () => request<{ items: ExpiryReminder[] }>("/reminders"),
  deleteReminder: (id: string) => request<void>(`/reminders/${id}`, { method: "DELETE" }),

  // Admin
  getAdminSources: () => request<{ items: AdminSource[] }>("/admin/sources"),
  getIngestionRuns: () => request<{ items: IngestionRun[] }>("/admin/ingestion-runs"),
  triggerIngestion: (sourceId: string) =>
    request<{ run_id: string }>(`/admin/sources/${sourceId}/ingest`, { method: "POST" }),
  getReviewQueue: () => request<{ items: ReviewQueueItem[] }>("/admin/review-queue"),
  resolveReviewItem: (id: string, resolution: "approve" | "reject", note: string) =>
    request<void>(`/admin/review-queue/${id}/resolve`, {
      method: "POST",
      body: JSON.stringify({ resolution, note }),
    }),
  getSafetyBlocks: () => request<{ items: SafetyBlockItem[] }>("/admin/safety-blocks"),
};