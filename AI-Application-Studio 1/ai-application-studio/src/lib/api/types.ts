export type VerificationStatus = "verified" | "partially_verified" | "user_entered" | "unknown";

export type ProductCategory = "food" | "supplement" | "cosmetic" | "household" | "medicine";

export type SupportedLocale = "en" | "hi" | "mr";

export type UserRole = "user" | "reviewer" | "admin";

export type ScanState =
  | "created"
  | "quality_check"
  | "extracting"
  | "resolving"
  | "needs_confirmation"
  | "analyzing"
  | "complete"
  | "retake_required"
  | "failed"
  | "blocked";

export interface ProblemDetails {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  code?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  locale: SupportedLocale;
  role: UserRole;
  declaredAllergens: string[];
  avoidList: string[];
}

export interface ConsentRecord {
  id: string;
  purpose: string;
  policyVersion: string;
  grantedAt: string;
  revokedAt?: string;
}

export interface QualityGateResult {
  passed: boolean;
  blurScore: number;
  glareDetected: boolean;
  rotationDeg: number;
  cropIssue: boolean;
  guidance: string;
}

export interface ExtractedField {
  key: string;
  label: string;
  value: string;
  confidence: number;
  status: VerificationStatus;
  userCorrected?: boolean;
}

export interface CandidateVariant {
  variantId: string;
  productId: string;
  brand: string;
  name: string;
  packSize: string;
  barcode?: string;
  market: string;
  confidence: number;
  category: ProductCategory;
}

export interface ScanRecord {
  id: string;
  state: ScanState;
  category: ProductCategory;
  productName: string;
  brand: string;
  barcode?: string;
  packSize?: string;
  confidence: number;
  createdAt: string;
  reportId?: string;
  notes?: string;
  expiryDate?: string;
  allergenPotentialMatches: string[];
}

export interface ScanDetail {
  scan_id: string;
  state: ScanState;
  report_id?: string;
  extracted_fields?: ExtractedField[];
  candidates?: CandidateVariant[];
  quality_gate?: QualityGateResult;
  detail?: string;
}

export interface Citation {
  id: string;
  sourceName: string;
  sourceType: "official_label" | "fssai" | "ifct" | "usda" | "openfoodfacts" | "dailymed";
  versionDate: string;
  section: string;
  url?: string;
}

export interface NutritionRow {
  nutrient: string;
  per100g: number | null;
  perServing: number | null;
  unit: string;
  dailyValuePct?: number | null;
  status: VerificationStatus;
}

export interface ReportSection {
  id: string;
  title: string;
  summary: string;
  status: VerificationStatus;
  citationIds: string[];
}

export interface ProductReport {
  id: string;
  scanId: string;
  productId: string;
  variantId: string;
  brand: string;
  name: string;
  packSize: string;
  servingSize: string;
  barcode?: string;
  category: ProductCategory;
  market: string;
  locale: SupportedLocale;
  identityStatus: VerificationStatus;
  safetyStatus: "approved" | "qualified" | "blocked";
  modelVersion: string;
  promptVersion: string;
  evidenceVersion: string;
  generatedAt: string;
  ingredients: { text: string; status: VerificationStatus; citationIds: string[] };
  nutrition: NutritionRow[];
  allergenCheck: {
    checkedAgainst: string[];
    potentialMatches: { allergen: string; matchedTerm: string; note: string }[];
    disclaimer: string;
  };
  sections: ReportSection[];
  citations: Citation[];
}

export interface NutrientSourceRow {
  foodName: string;
  localName?: string;
  amountPer100g: number;
  unit: string;
  source: string;
  caveat: string;
}

export interface ExpiryReminder {
  id: string;
  scanId: string;
  productName: string;
  brand: string;
  expiryDate: string;
  remindDaysBefore: number;
  status: "scheduled" | "sent" | "cancelled";
}

export interface AdminSource {
  id: string;
  name: string;
  adapter: string;
  schedule: string;
  lastRunAt: string;
  lastStatus: "success" | "failed" | "running";
  recordsCount: number;
}

export interface IngestionRun {
  id: string;
  sourceId: string;
  sourceName: string;
  status: "success" | "failed" | "running";
  recordsProcessed: number;
  startedAt: string;
  finishedAt?: string;
}

export interface DashboardActivityPoint {
  day: string;
  barcode: number;
  photo: number;
}

export interface DashboardSummary {
  total_scans: number;
  verified_reports: number;
  allergen_alert_count: number;
  reminders_count: number;
  activity: DashboardActivityPoint[];
  recent_scans: ScanRecord[];
}

export interface ReviewQueueItem {
  id: string;
  reason: "low_confidence_match" | "ocr_conflict" | "safety_block" | "user_feedback";
  productLabel: string;
  category: ProductCategory;
  createdAt: string;
  status: "pending" | "resolved";
  summary: string;
}

export interface SafetyBlockItem {
  id: string;
  reportId: string;
  category: ProductCategory;
  ruleTriggered: string;
  createdAt: string;
  reason: string;
}