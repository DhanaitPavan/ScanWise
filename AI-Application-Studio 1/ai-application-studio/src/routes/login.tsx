import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ScanLine, Mail, Phone, ArrowRight, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { PublicHeader } from "@/components/PublicHeader";
import { getAuthAdapter } from "@/lib/auth-adapter";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign In — ScanWise AI" },
      { name: "description", content: "Sign in to ScanWise AI with email, phone OTP, or Google." },
      { property: "og:title", content: "Sign In — ScanWise AI" },
      { property: "og:description", content: "Access your scan history, allergen profile, and expiry reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("+91 ");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (method === "email") {
      if (!email.trim() || !password.trim()) {
        setError("Please enter both your email and password.");
        return;
      }
    } else {
      if (phone.replace(/\D/g, "").length < 10) {
        setError("Please enter a valid 10-digit Indian mobile number.");
        return;
      }
      if (!otpSent) {
        setLoading(true);
        try {
          await getAuthAdapter().sendOtp(phone);
          setOtpSent(true);
          toast.success("Verification code sent.");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not send a code.");
        } finally {
          setLoading(false);
        }
        return;
      }
      if (!/^\d{6}$/.test(otp.trim())) {
        setError("Enter the 6-digit verification code.");
        return;
      }
    }

    setLoading(true);
    try {
      const auth = getAuthAdapter();
      if (method === "email") await auth.signIn(email, password);
      else await auth.verifyOtp(phone, otp);
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Signed in successfully.");
      navigate({ to: "/dashboard" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />
      <div className="mx-auto flex max-w-md flex-col px-4 py-14 sm:px-6">
        <div className="rounded-lg border border-border bg-card p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-2 text-primary">
            <ScanLine className="h-5 w-5" />
            <span className="text-sm font-semibold">ScanWise AI</span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-normal">Sign in to your account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Access your scan history, declared allergens, and expiry reminders.
          </p>

          {/* Auth Method Toggle */}
          <div className="mt-6 grid grid-cols-2 rounded-lg bg-muted p-1 text-sm font-medium">
            <Button variant="plain"
              type="button"
              onClick={() => { setMethod("email"); setError(null); }}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 transition-colors ${
                method === "email" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground"
              }`}
            >
              <Mail className="h-4 w-4" /> Email
            </Button>
            <Button variant="plain"
              type="button"
              onClick={() => { setMethod("phone"); setError(null); }}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 transition-colors ${
                method === "phone" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground"
              }`}
            >
              <Phone className="h-4 w-4" /> Phone OTP
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {method === "email" ? (
              <>
                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.in"
                    className="mt-1.5 w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="block text-sm font-medium">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="login-phone" className="block text-sm font-medium">
                    Mobile number (India)
                  </label>
                  <input
                    id="login-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                {otpSent && (
                  <div>
                    <label htmlFor="login-otp" className="block text-sm font-medium">
                      One-time verification code
                    </label>
                    <input
                      id="login-otp"
                      type="text"
                      inputMode="numeric"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="6-digit OTP"
                      className="mt-1.5 w-full rounded-lg border border-input bg-background px-3.5 py-2.5 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                )}
              </>
            )}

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
              {method === "phone" && !otpSent ? "Send OTP" : "Sign in"}
            </Button>
          </form>

          <Button type="button" variant="outline" className="mt-4 w-full" onClick={async () => { try { await getAuthAdapter().signInWithGoogle(); } catch (err) { setError(err instanceof Error ? err.message : "Google sign-in is unavailable."); } }}>Continue with Google</Button>
          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            <Link
              to="/dashboard"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2 text-xs font-medium text-secondary-foreground hover:bg-accent"
            >
              Open UI Preview Dashboard <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/scan"
              className="text-center text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              Open scan page without signing in
            </Link>
          </div>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            New to ScanWise AI?{" "}
            <Link to="/register" className="font-medium text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}