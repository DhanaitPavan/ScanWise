import { isBackendConfigured, scanwiseApi, setStoredToken } from "@/lib/api/client";
import type { SupportedLocale } from "@/lib/api/types";

/**
 * AuthAdapter interface used by /login and /register.
 * Uses the configured managed OIDC adapter if provided, or falls back to
 * the connected FastAPI /api/v1/auth endpoints when VITE_API_BASE_URL is set.
 */
export interface AuthAdapter {
  signIn(email: string, password: string): Promise<void>;
  register(input: {
    name: string;
    email: string;
    password: string;
    locale: string;
    consent: boolean;
  }): Promise<{ requiresConfirmation: boolean }>;
  sendOtp(phone: string): Promise<void>;
  verifyOtp(phone: string, otp: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
}

const fastApiAuthAdapter: AuthAdapter = {
  async signIn(email, password) {
    const tokens = await scanwiseApi.login({ email, password });
    setStoredToken(tokens.access_token);
  },
  async register(input) {
    const res = await scanwiseApi.register({
      name: input.name,
      email: input.email,
      password: input.password,
      locale: (input.locale as SupportedLocale) || "en",
      consent: input.consent,
    });
    return { requiresConfirmation: Boolean(res.requiresConfirmation) };
  },
  async sendOtp(phone) {
    await scanwiseApi.sendOtp(phone);
  },
  async verifyOtp(phone, otp) {
    const tokens = await scanwiseApi.verifyOtp(phone, otp);
    setStoredToken(tokens.access_token);
  },
  async signInWithGoogle() {
    throw new Error("Google OIDC sign-in is not configured yet. Please sign in with email or phone OTP.");
  },
};

let adapter: AuthAdapter | null = null;
export function configureAuthAdapter(next: AuthAdapter) {
  adapter = next;
}

export function getAuthAdapter(): AuthAdapter {
  if (adapter) return adapter;
  if (isBackendConfigured) return fastApiAuthAdapter;
  throw new Error("Sign-in is not connected yet. Your managed sign-in provider must be configured first.");
}
