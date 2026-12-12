import { Button } from "@/components/ui/button";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ScanLine, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { PublicHeader } from "@/components/PublicHeader";
import { getAuthAdapter } from "@/lib/auth-adapter";
import type { SupportedLocale } from "@/lib/api/types";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create Account — ScanWise AI" },
      { name: "description", content: "Create a ScanWise AI account to save scan history, allergens, and expiry reminders." },
      { property: "og:title", content: "Create Account — ScanWise AI" },
      { property: "og:description", content: "DPDP Act 2023 aligned account setup with language and allergen preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [locale, setLocale] = useState<SupportedLocale>("en");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !email.trim() || password.length < 8) {
      setError("Enter your name, a valid email, and a password of at least 8 characters.");
      return;
    }
    if (!consent) {
      setError("Please review and accept the DPDP Act 2023 data processing consent to continue.");
      return;
    }

    setLoading(true);
    try {
      const result = await getAuthAdapter().register({ name, email, password, locale, consent });
      if (result.requiresConfirmation) {
        toast.success("Check your email to confirm your account before signing in.");
      } else {
        toast.success("Account created. You can now sign in.");
        navigate({ to: "/login" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />
      <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6">
        <div className="rounded-lg border border-border bg-card p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-2 text-primary">
            <ScanLine className="h-5 w-5" />
            <span className="text-sm font-semibold">ScanWise AI</span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-normal">Create your account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Save scan history, configure allergen alerts, and manage expiry reminders.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium">Full name</label>
              <input
                id="reg-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="mt-1.5 w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium">Email address</label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                className="mt-1.5 w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium">Password</label>
              <input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label htmlFor="reg-locale" className="block text-sm font-medium">Preferred report language</label>
              <select
                id="reg-locale"
                value={locale}
                onChange={(e) => setLocale(e.target.value as SupportedLocale)}
                className="mt-1.5 w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="en">English (en)</option>
                <option value="hi">हिन्दी (hi)</option>
                <option value="mr">मराठी (mr)</option>
              </select>
            </div>

            <label className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-primary"
              />
              <span>
                I consent to ScanWise AI storing my scan history and allergen preferences in India
                under the DPDP Act 2023 policy (v1.0). I can revoke consent or delete my data anytime.
              </span>
            </label>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button variant="plain"
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Create account
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}