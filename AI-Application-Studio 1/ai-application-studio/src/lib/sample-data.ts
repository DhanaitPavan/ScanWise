import type {
  AdminSource,
  ConsentRecord,
  ExpiryReminder,
  NutrientSourceRow,
  ProductReport,
  ReviewQueueItem,
  SafetyBlockItem,
  ScanRecord,
  UserProfile,
} from "./api/types";

/**
 * UI preview sample data used only when the custom FastAPI backend is not connected.
 * Every report and assistant screen explicitly labels preview data and never fabricates AI output.
 */

export const SAMPLE_USER: UserProfile = {
  id: "usr_demo_01",
  email: "aarav.sharma@example.in",
  name: "Aarav Sharma",
  locale: "en",
  role: "admin",
  declaredAllergens: ["Peanuts", "Milk", "Soy"],
  avoidList: ["Palm oil", "Artificial sweeteners"],
};

export const SAMPLE_CONSENTS: ConsentRecord[] = [
  { id: "cns_1", purpose: "Scan history & label storage (India region)", policyVersion: "v1.0-DPDP", grantedAt: "2026-11-12" },
  { id: "cns_2", purpose: "Expiry reminder notifications", policyVersion: "v1.0-DPDP", grantedAt: "2026-11-12" },
  { id: "cns_3", purpose: "Allergen & avoid-list matching", policyVersion: "v1.0-DPDP", grantedAt: "2026-11-15" },
];

export const SAMPLE_SCANS: ScanRecord[] = [
  { id: "scn_101", state: "complete", category: "food", productName: "Rolled Oats — High Fibre", brand: "True Elements", barcode: "8906112660142", packSize: "1 kg", confidence: 0.97, createdAt: "2026-12-06T09:15:00Z", reportId: "rpt_101", expiryDate: "2027-04-15", notes: "Breakfast staple", allergenPotentialMatches: [] },
  { id: "scn_102", state: "complete", category: "food", productName: "Crunchy Peanut Butter Unsweetened", brand: "Pintola", barcode: "8906097590218", packSize: "510 g", confidence: 0.95, createdAt: "2026-12-05T16:40:00Z", reportId: "rpt_102", expiryDate: "2027-01-20", notes: "Contains peanuts — flagged", allergenPotentialMatches: ["Peanuts"] },
  { id: "scn_103", state: "complete", category: "food", productName: "Dark Chocolate 70% Cocoa", brand: "Amul", barcode: "8901262150118", packSize: "150 g", confidence: 0.92, createdAt: "2026-12-04T11:20:00Z", reportId: "rpt_103", expiryDate: "2026-12-28", allergenPotentialMatches: ["Milk", "Soy"] },
  { id: "scn_104", state: "needs_confirmation", category: "supplement", productName: "Vitamin D3 2000 IU Softgels", brand: "Carbamide Forte", packSize: "120 caps", confidence: 0.74, createdAt: "2026-12-03T19:05:00Z", allergenPotentialMatches: [] },
];

export const SAMPLE_SCAN_ACTIVITY = [
  { day: "Mon", barcode: 4, photo: 2 },
  { day: "Tue", barcode: 6, photo: 3 },
  { day: "Wed", barcode: 3, photo: 5 },
  { day: "Thu", barcode: 8, photo: 4 },
  { day: "Fri", barcode: 5, photo: 6 },
  { day: "Sat", barcode: 9, photo: 5 },
  { day: "Sun", barcode: 7, photo: 3 },
];

export const SAMPLE_REPORTS: Record<string, ProductReport> = {
  rpt_101: {
    id: "rpt_101",
    scanId: "scn_101",
    productId: "prd_101",
    variantId: "var_101",
    brand: "True Elements",
    name: "Rolled Oats — High Fibre",
    packSize: "1 kg",
    servingSize: "40 g",
    barcode: "8906112660142",
    category: "food",
    market: "IN",
    locale: "en",
    identityStatus: "verified",
    safetyStatus: "approved",
    modelVersion: "deterministic-v1 + explainer-v1",
    promptVersion: "v1.2",
    evidenceVersion: "ev-2026-12-01",
    generatedAt: "2026-12-06T09:15:08Z",
    ingredients: {
      text: "100% Wholegrain Rolled Oats. Processed in a facility that also handles tree nuts and soy.",
      status: "verified",
      citationIds: ["cit_1", "cit_2"],
    },
    nutrition: [
      { nutrient: "Energy", per100g: 389, perServing: 155.6, unit: "kcal", dailyValuePct: 8, status: "verified" },
      { nutrient: "Protein", per100g: 13.5, perServing: 5.4, unit: "g", dailyValuePct: 11, status: "verified" },
      { nutrient: "Carbohydrates", per100g: 66.3, perServing: 26.5, unit: "g", dailyValuePct: 10, status: "verified" },
      { nutrient: "Dietary Fibre", per100g: 10.6, perServing: 4.2, unit: "g", dailyValuePct: 15, status: "verified" },
      { nutrient: "Added Sugars", per100g: 0, perServing: 0, unit: "g", dailyValuePct: 0, status: "verified" },
      { nutrient: "Total Fat", per100g: 6.9, perServing: 2.8, unit: "g", dailyValuePct: 4, status: "verified" },
      { nutrient: "Sodium", per100g: 6, perServing: 2.4, unit: "mg", dailyValuePct: 0, status: "partially_verified" },
      { nutrient: "Trans Fat", per100g: null, perServing: null, unit: "g", dailyValuePct: null, status: "unknown" },
    ],
    allergenCheck: {
      checkedAgainst: ["Peanuts", "Milk", "Soy", "Palm oil"],
      potentialMatches: [
        {
          allergen: "Soy",
          matchedTerm: "facility that also handles tree nuts and soy",
          note: "Precautionary advisory statement on pack — potential cross-contact match.",
        },
      ],
      disclaimer:
        "Allergen checks flag potential matches based on declared label text only and are never a guarantee of allergen absence.",
    },
    sections: [
      {
        id: "sec_1",
        title: "Ingredient Simplicity",
        summary: "Single-ingredient wholegrain rolled oats with zero added sugars or palm oil declared on the FSSAI label.",
        status: "verified",
        citationIds: ["cit_1"],
      },
      {
        id: "sec_2",
        title: "Fibre & Protein Profile",
        summary: "Provides 10.6 g dietary fibre and 13.5 g protein per 100 g, consistent with IFCT wholegrain oat reference values.",
        status: "verified",
        citationIds: ["cit_1", "cit_3"],
      },
      {
        id: "sec_3",
        title: "Missing Lab Fields",
        summary: "Trans fat per 100 g is not explicitly printed on the scanned panel and is marked unknown rather than estimated.",
        status: "unknown",
        citationIds: ["cit_2"],
      },
    ],
    citations: [
      { id: "cit_1", sourceName: "OpenFoodFacts India — GTIN 8906112660142", sourceType: "openfoodfacts", versionDate: "2026-11-28", section: "Ingredients & Nutrition Panel" },
      { id: "cit_2", sourceName: "Scanned Label OCR (User Confirmed)", sourceType: "official_label", versionDate: "2026-12-06", section: "Back-of-Pack Panel" },
      { id: "cit_3", sourceName: "ICMR-NIN IFCT Food Composition Table", sourceType: "ifct", versionDate: "2026-01-15", section: "Cereals & Millets — Oats" },
    ],
  },
  rpt_102: {
    id: "rpt_102",
    scanId: "scn_102",
    productId: "prd_102",
    variantId: "var_102",
    brand: "Pintola",
    name: "Crunchy Peanut Butter Unsweetened",
    packSize: "510 g",
    servingSize: "32 g",
    barcode: "8906097590218",
    category: "food",
    market: "IN",
    locale: "en",
    identityStatus: "verified",
    safetyStatus: "approved",
    modelVersion: "deterministic-v1 + explainer-v1",
    promptVersion: "v1.2",
    evidenceVersion: "ev-2026-12-01",
    generatedAt: "2026-12-05T16:40:06Z",
    ingredients: { text: "100% Roasted Peanuts.", status: "verified", citationIds: ["cit_10"] },
    nutrition: [
      { nutrient: "Energy", per100g: 625, perServing: 200, unit: "kcal", dailyValuePct: 10, status: "verified" },
      { nutrient: "Protein", per100g: 30, perServing: 9.6, unit: "g", dailyValuePct: 19, status: "verified" },
      { nutrient: "Carbohydrates", per100g: 19, perServing: 6.1, unit: "g", dailyValuePct: 2, status: "verified" },
      { nutrient: "Dietary Fibre", per100g: 9, perServing: 2.9, unit: "g", dailyValuePct: 10, status: "verified" },
      { nutrient: "Added Sugars", per100g: 0, perServing: 0, unit: "g", dailyValuePct: 0, status: "verified" },
      { nutrient: "Total Fat", per100g: 49, perServing: 15.7, unit: "g", dailyValuePct: 24, status: "verified" },
      { nutrient: "Sodium", per100g: 18, perServing: 5.8, unit: "mg", dailyValuePct: 0, status: "verified" },
    ],
    allergenCheck: {
      checkedAgainst: ["Peanuts", "Milk", "Soy"],
      potentialMatches: [
        { allergen: "Peanuts", matchedTerm: "100% Roasted Peanuts", note: "Direct ingredient match with your declared allergen list." },
      ],
      disclaimer:
        "Allergen checks flag potential matches based on declared label text only and are never a guarantee of allergen absence.",
    },
    sections: [
      {
        id: "sec_p1",
        title: "High Protein & Zero Added Sugar",
        summary: "Contains 30 g protein per 100 g with no added sugar, hydrogenated oils, or stabilizers.",
        status: "verified",
        citationIds: ["cit_10"],
      },
    ],
    citations: [
      { id: "cit_10", sourceName: "OpenFoodFacts India — GTIN 8906097590218", sourceType: "openfoodfacts", versionDate: "2026-11-30", section: "Nutrition & Ingredients" },
    ],
  },
  rpt_103: {
    id: "rpt_103",
    scanId: "scn_103",
    productId: "prd_103",
    variantId: "var_103",
    brand: "Amul",
    name: "Dark Chocolate 70% Cocoa",
    packSize: "150 g",
    servingSize: "25 g",
    barcode: "8901262150118",
    category: "food",
    market: "IN",
    locale: "en",
    identityStatus: "verified",
    safetyStatus: "qualified",
    modelVersion: "deterministic-v1 + explainer-v1",
    promptVersion: "v1.2",
    evidenceVersion: "ev-2026-12-01",
    generatedAt: "2026-12-04T11:20:09Z",
    ingredients: {
      text: "Cocoa Solids (70%), Sugar, Cocoa Butter, Permitted Emulsifiers (E322 Soy Lecithin, E476). May contain traces of milk solids and nuts.",
      status: "verified",
      citationIds: ["cit_20"],
    },
    nutrition: [
      { nutrient: "Energy", per100g: 562, perServing: 140.5, unit: "kcal", dailyValuePct: 7, status: "verified" },
      { nutrient: "Protein", per100g: 8.5, perServing: 2.1, unit: "g", dailyValuePct: 4, status: "verified" },
      { nutrient: "Carbohydrates", per100g: 43, perServing: 10.8, unit: "g", dailyValuePct: 4, status: "verified" },
      { nutrient: "Dietary Fibre", per100g: null, perServing: null, unit: "g", dailyValuePct: null, status: "unknown" },
      { nutrient: "Added Sugars", per100g: 28, perServing: 7, unit: "g", dailyValuePct: 14, status: "partially_verified" },
      { nutrient: "Total Fat", per100g: 39.5, perServing: 9.9, unit: "g", dailyValuePct: 15, status: "verified" },
      { nutrient: "Sodium", per100g: 24, perServing: 6, unit: "mg", dailyValuePct: 0, status: "verified" },
    ],
    allergenCheck: {
      checkedAgainst: ["Peanuts", "Milk", "Soy"],
      potentialMatches: [
        { allergen: "Soy", matchedTerm: "E322 Soy Lecithin", note: "Declared emulsifier derived from soy." },
        { allergen: "Milk", matchedTerm: "May contain traces of milk solids", note: "Precautionary allergen statement on label." },
      ],
      disclaimer:
        "Allergen checks flag potential matches based on declared label text only and are never a guarantee of allergen absence.",
    },
    sections: [
      {
        id: "sec_c1",
        title: "Cocoa & Sugar Balance",
        summary: "70% cocoa solids with 28 g declared added sugars per 100 g. Dietary fibre is not reported on the pack.",
        status: "partially_verified",
        citationIds: ["cit_20"],
      },
    ],
    citations: [
      { id: "cit_20", sourceName: "OpenFoodFacts India — GTIN 8901262150118", sourceType: "openfoodfacts", versionDate: "2026-11-22", section: "Label Extract" },
    ],
  },
};

export const SAMPLE_NATURE_FIRST: Record<string, NutrientSourceRow[]> = {
  Iron: [
    { foodName: "Amaranth leaves (Chaulai)", localName: "चौलाई / माठ", amountPer100g: 11.4, unit: "mg", source: "ICMR-NIN IFCT 2017", caveat: "Non-heme iron; pair with vitamin C (amla, lemon) to improve absorption." },
    { foodName: "Garden cress seeds (Halim)", localName: "हलीम", amountPer100g: 17.2, unit: "mg", source: "ICMR-NIN IFCT 2017", caveat: "Typically consumed in small 5–10 g portions; soak before use." },
    { foodName: "Roasted Bengal gram (Chana)", localName: "भुना चना", amountPer100g: 6.8, unit: "mg", source: "ICMR-NIN IFCT 2017", caveat: "Phytates reduce bioavailability; sprouting or roasting helps." },
    { foodName: "Sesame seeds (Til, black)", localName: "काला तिल", amountPer100g: 13.9, unit: "mg", source: "ICMR-NIN IFCT 2017", caveat: "High oxalate content; modest serving sizes recommended." },
  ],
  Protein: [
    { foodName: "Soybeans (dry, whole)", localName: "सोयाबीन", amountPer100g: 37.8, unit: "g", source: "ICMR-NIN IFCT 2017", caveat: "Cook thoroughly to deactivate trypsin inhibitors; soy is a major allergen." },
    { foodName: "Moong dal (green gram, split)", localName: "मूंग दाल", amountPer100g: 23.9, unit: "g", source: "ICMR-NIN IFCT 2017", caveat: "Dry weight value; cooked dal absorbs ~2.5x water." },
    { foodName: "Paneer (low-fat cow milk)", localName: "पनीर", amountPer100g: 18.9, unit: "g", source: "ICMR-NIN IFCT 2017", caveat: "Contains milk protein (dairy allergen)." },
    { foodName: "Roasted peanuts", localName: "मूंगफली", amountPer100g: 25.8, unit: "g", source: "USDA FoodData Central", caveat: "Energy-dense; peanut is a common allergen." },
  ],
  Calcium: [
    { foodName: "Finger millet (Ragi)", localName: "रागी / नाचणी", amountPer100g: 364, unit: "mg", source: "ICMR-NIN IFCT 2017", caveat: "Highest calcium among common Indian cereals." },
    { foodName: "Sesame seeds (white, unhulled)", localName: "सफेद तिल", amountPer100g: 1283, unit: "mg", source: "ICMR-NIN IFCT 2017", caveat: "Unhulled seeds hold most calcium; oxalates limit absorption." },
    { foodName: "Drumstick leaves (Moringa)", localName: "सहजन पत्तियां", amountPer100g: 314, unit: "mg", source: "ICMR-NIN IFCT 2017", caveat: "Fresh leaf weight; lightly steam to retain micronutrients." },
  ],
  "Dietary Fibre": [
    { foodName: "Wholegrain rolled oats", localName: "ओट्स", amountPer100g: 10.6, unit: "g", source: "USDA FoodData Central", caveat: "Rich in soluble beta-glucan fibre; hydrate well." },
    { foodName: "Guava (white flesh)", localName: "अमरूद / पेरू", amountPer100g: 8.6, unit: "g", source: "ICMR-NIN IFCT 2017", caveat: "Edible peel and seeds contribute most of the insoluble fibre." },
    { foodName: "Chia seeds", localName: "चिया बीज", amountPer100g: 34.4, unit: "g", source: "USDA FoodData Central", caveat: "Always soak before eating; typical serving is 10–15 g." },
  ],
};

export const SAMPLE_REMINDERS: ExpiryReminder[] = [
  { id: "rem_1", scanId: "scn_103", productName: "Dark Chocolate 70% Cocoa", brand: "Amul", expiryDate: "2026-12-28", remindDaysBefore: 7, status: "scheduled" },
  { id: "rem_2", scanId: "scn_102", productName: "Crunchy Peanut Butter Unsweetened", brand: "Pintola", expiryDate: "2027-01-20", remindDaysBefore: 14, status: "scheduled" },
  { id: "rem_3", scanId: "scn_101", productName: "Rolled Oats — High Fibre", brand: "True Elements", expiryDate: "2027-04-15", remindDaysBefore: 14, status: "scheduled" },
];

export const SAMPLE_ADMIN_SOURCES: AdminSource[] = [
  { id: "src_1", name: "OpenFoodFacts India", adapter: "openfoodfacts", schedule: "Daily 02:00 IST", lastRunAt: "2026-12-06T02:04:00Z", lastStatus: "success", recordsCount: 48210 },
  { id: "src_2", name: "ICMR-NIN IFCT 2017", adapter: "ifct", schedule: "Monthly", lastRunAt: "2026-12-01T00:12:00Z", lastStatus: "success", recordsCount: 528 },
  { id: "src_3", name: "FSSAI Labelling Standards", adapter: "fssai_pages", schedule: "Weekly", lastRunAt: "2026-12-05T03:00:00Z", lastStatus: "success", recordsCount: 114 },
  { id: "src_4", name: "USDA FoodData Central", adapter: "usda", schedule: "Monthly", lastRunAt: "2026-11-29T04:30:00Z", lastStatus: "failed", recordsCount: 12400 },
];

export const SAMPLE_REVIEW_QUEUE: ReviewQueueItem[] = [
  { id: "rev_1", reason: "low_confidence_match", productLabel: "Carbamide Forte Vitamin D3 2000 IU", category: "supplement", createdAt: "2026-12-06T08:12:00Z", status: "pending", summary: "Pack count OCR read '120' vs catalogue '60' (confidence 0.74)." },
  { id: "rev_2", reason: "ocr_conflict", productLabel: "Amul Dark Chocolate 70%", category: "food", createdAt: "2026-12-05T14:22:00Z", status: "pending", summary: "Added sugar declared as 28 g on pack vs 26.5 g in cached OpenFoodFacts record." },
  { id: "rev_3", reason: "user_feedback", productLabel: "True Elements Rolled Oats 1 kg", category: "food", createdAt: "2026-12-04T10:05:00Z", status: "resolved", summary: "User flagged missing trans fat field; confirmed absent on back panel." },
];

export const SAMPLE_SAFETY_BLOCKS: SafetyBlockItem[] = [
  { id: "sb_1", reportId: "rpt_blocked_09", category: "medicine", ruleTriggered: "MEDICINE_FEATURE_FLAG_DISABLED", createdAt: "2026-12-06T07:45:00Z", reason: "Medicine category is gated behind Phase 5 expert review sign-off." },
  { id: "sb_2", reportId: "rpt_blocked_08", category: "supplement", ruleTriggered: "INPUT_GATE_DOSING_REQUEST", createdAt: "2026-12-05T21:18:00Z", reason: "Assistant message requested personalized dosing advice; safe refusal returned." },
];