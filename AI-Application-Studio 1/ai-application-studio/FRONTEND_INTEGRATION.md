# ScanWise AI frontend integration

## Supported stack
This Lovable environment uses TanStack Start with React, TypeScript, Tailwind v4,
shadcn and TanStack Query. The PDF specifies Next.js; that framework cannot run
in this environment. The Python FastAPI backend, workers and data architecture
have not been replaced or implemented here.

## Current status
All ten frontend screens are navigable. Dashboard, comparison, NatureFirst,
history and admin screens are explicitly marked sample previews. They do not
represent real saved user data or real verified product evidence. Sample edits
last only until the page is reset. Real OCR, identity resolution, generation,
translation, reminders, ingestion and permissions belong to your backend.

## Configure FastAPI
Set `VITE_API_BASE_URL` to your HTTPS API base, including `/api/v1`.
The browser client is in `src/lib/api/client.ts`. It attaches an in-memory
bearer token or uses HttpOnly session cookies via `credentials: include`.
Configure CORS for the exact frontend origin, credentials, methods, and headers.
Never place private provider keys in any `VITE_` variable.

The API types are handwritten frontend DTOs, not generated from OpenAPI.
Provide the backend OpenAPI document before production integration to generate
or reconcile request/response schemas, snake_case mappings, cursor pagination,
RFC 9457 errors and status codes. ScanDetail expects `scan_id`, `state`,
`report_id`, `extracted_fields`, `candidates`, and optional `quality_gate`.
The scan states follow page 13 of the plan. The current scan flow uses polling
as the documented fallback; SSE streaming remains an integration task.

Uploads request `/uploads/presign`, PUT actual image bytes to `upload_url`, and
create scans using the returned `media_key`. Camera capture creates a real image.
Blur, glare, crop and rotation scores are not computed or fabricated locally.
Live report IDs load through TanStack Query; failed reads never substitute
sample reports. The three reserved `rpt_101`, `rpt_102`, `rpt_103` IDs are previews.

## Managed authentication
Configure the selected OIDC SDK through `configureAuthAdapter()` in
`src/lib/auth-adapter.ts`. Email/password, Google and phone OTP controls
currently return a configuration error, not a successful sign-in.
After provider verification, attach a short-lived token using `setStoredToken()`
(memory only), or have your backend issue secure HttpOnly cookies.
Register requires name, locale and consent. Confirmation-required registration
does not create a frontend session. FastAPI must validate JWT issuer, audience,
signature, expiry, resource ownership and admin/reviewer permissions.

## Remaining production work
- Provider configuration, authenticated account/profile reads and sign-out.
- Replace each sample data query with backend queries, including paginated history,
  source registry, ingestion runs, review queue, reminders and consents.
- Wire SSE scan/assistant event contracts, visible tool-call status and two-phase
  assistant write confirmation; currently the assistant client expects JSON.
- Complete product catalogue selection for 2–5 comparison variants and nutrient
  search against the backend; previews use a fixed sample selection only.
- Human-reviewed English/Hindi/Marathi translations and glossary validation.
- BarcodeDetector/zxing fallback, push notification delivery and PWA offline rules.
- Validate safety-block and emergency states against the real backend; medicine
  remains unavailable. Do not launch medicine without expert approval.
- Audit WCAG 2.2 AA, real authenticated flows, retention and DPDP obligations.

## Checks performed
Focused tests cover GTIN check digits, the 2–5 comparison limit and user-confirmed
expiry dates. Playwright checks all ten pages on desktop and a 390 px phone,
invalid input, unavailable-backend behavior and sample extraction/report dialogs.
No live backend or real authenticated flow was available for verification.