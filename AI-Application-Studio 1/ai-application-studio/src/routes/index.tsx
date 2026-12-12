import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ScanLine,
  ShieldCheck,
  FileSearch,
  Scale,
  Leaf,
  Languages,
  Lock,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import kitchenAsset from "@/assets/scanwise-kitchen.asset.json";
import { PublicHeader } from "@/components/PublicHeader";
import { VerificationBadge } from "@/components/VerificationBadge";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ScanWise AI — Evidence-First Product & Label Intelligence" },
      {
        name: "description",
        content:
          "Turn any product photo, barcode, or label upload into a cited, plain-language report. Built for India's packaged food, supplements, and everyday products.",
      },
      { property: "og:title", content: "ScanWise AI — Evidence-First Product & Label Intelligence" },
      {
        property: "og:description",
        content:
          "Cited, plain-language product reports with deterministic verification, allergen checks, and NatureFirst nutrient lookups.",
      },
      { property: "og:image", content: kitchenAsset.url },
      { name: "twitter:image", content: kitchenAsset.url },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const PIPELINE_STEPS = [
  { step: "01", title: "Capture & Quality Gate", desc: "Camera, file upload, or GTIN barcode with blur, glare, and crop checks." },
  { step: "02", title: "OCR & Variant Resolution", desc: "Extracts ingredients, nutrition, batch, and expiry, matched to exact pack variants." },
  { step: "03", title: "Deterministic Verification", desc: "Unit math, allergen matching, and safety gates run in code — never guessed by an LLM." },
  { step: "04", title: "Cited Plain-Language Report", desc: "Every field tagged verified, partially verified, user-entered, or unknown with source IDs." },
];

const CAPABILITIES = [
  {
    icon: FileSearch,
    title: "Cited, Field-Level Reports",
    desc: "Every nutrition value, ingredient claim, and warning links to its source version (FSSAI, IFCT, OpenFoodFacts, or confirmed label).",
  },
  {
    icon: AlertTriangle,
    title: "Allergen & Avoid-List Checks",
    desc: "Flags potential matches against your declared allergens and avoid list, always phrased transparently without false guarantees.",
  },
  {
    icon: Scale,
    title: "Normalized Comparisons",
    desc: "Compare 2 to 5 product variants side-by-side per 100 g or per serving, with missing fields explicitly shown as unknown.",
  },
  {
    icon: Leaf,
    title: "NatureFirst Nutrient Lookup",
    desc: "Discover whole-food sources for any nutrient from ICMR-NIN IFCT and USDA composition tables with units and dietary caveats.",
  },
  {
    icon: Languages,
    title: "English, Hindi & Marathi reports",
    desc: "Translate verified structured reports while preserving human-reviewed units and technical terminology.",
  },
  {
    icon: Lock,
    title: "Privacy & Consent",
    desc: "Controls for consent and scan deletion, designed for your backend’s India-region storage and retention policies.",
  },
];

function Index() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />

      <section className="landing-cover">
        <img src={kitchenAsset.url} alt="A shopper scanning a packaged oats nutrition label in a kitchen" />
        <div className="landing-cover-content">
          <p className="text-sm font-medium text-cover-muted">PRODUCT INTELLIGENCE · INDIA FIRST</p>
          <h1 className="landing-title mt-5 text-cover-foreground">ScanWise AI</h1>
          <p className="mt-5 max-w-lg text-2xl font-medium leading-snug text-cover-foreground">Know what’s inside.<br />See the evidence behind it.</p>
          <p className="mt-5 max-w-md text-base leading-relaxed text-cover-muted">From a label photo or barcode to a clear product report. Cited facts, transparent unknowns, and potential allergen matches—not guesswork.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/scan"><ScanLine />Scan a product<ArrowRight /></Link></Button>
            <Button asChild variant="secondary" size="lg"><Link to="/dashboard">Explore dashboard</Link></Button>
          </div>
          <p className="mt-6 text-xs text-cover-muted">Frontend preview · Live scanning requires your FastAPI service</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-8">
          <div><h2 className="text-xl font-semibold">Evidence you can inspect.</h2><p className="mt-1 text-sm text-muted-foreground">Verified, partially verified, user-entered, or unknown—each field tells you where it stands.</p></div>
          <Button asChild variant="outline"><Link to="/report/$id" params={{ id: "rpt_101" }}>View sample report<ArrowRight /></Link></Button>
        </div>
      </section>

      {/* 4-Step Deterministic Pipeline */}
      <section className="border-y border-border bg-card py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2
              className="text-2xl font-semibold tracking-normal sm:text-3xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              A fixed scan state machine — not a black-box chatbot
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Each stage saves its output before the next begins, with explicit retake, confirmation,
              and safety-block exits.
            </p>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STEPS.map((item) => (
              <div key={item.step} className="rounded-lg border border-border bg-background p-5">
                <span className="font-mono text-xs font-semibold text-primary">{item.step}</span>
                <h3 className="mt-2 text-base font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2
          className="text-2xl font-semibold tracking-normal sm:text-3xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Built for transparency, accuracy, and India-first everyday products
        </h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-lg border border-border bg-card p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <ScanLine className="h-4 w-4 text-primary" />
            ScanWise AI
          </div>
          <p className="text-xs">
            Informational product reports only. Not medical advice or diagnosis. Privacy obligations require review before launch.
          </p>
        </div>
      </footer>
    </div>
  );
}
