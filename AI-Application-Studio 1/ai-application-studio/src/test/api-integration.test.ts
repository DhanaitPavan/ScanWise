import { describe, expect, it, vi, beforeEach } from "vitest";
import { isReservedSampleReportId } from "@/lib/report-query";

describe("Frontend-backend integration contracts", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("treats only rpt_101..rpt_103 as sample reports, not live backend rpt_* IDs", () => {
    expect(isReservedSampleReportId("rpt_101")).toBe(true);
    expect(isReservedSampleReportId("rpt_102")).toBe(true);
    expect(isReservedSampleReportId("rpt_103")).toBe(true);
    expect(isReservedSampleReportId("rpt_a1b2c3d4e5f67890")).toBe(false);
  });

  it("stores bearer token on FastAPI login and clears it on logout", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "http://127.0.0.1:8000/api/v1");
    vi.resetModules();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: "jwt_test_token",
          refresh_token: "jwt_refresh_token",
          token_type: "bearer",
          expires_in: 1800,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { getAuthAdapter } = await import("@/lib/auth-adapter");
    const { getStoredToken, setStoredToken } = await import("@/lib/api/client");

    await getAuthAdapter().signIn("user@example.in", "strongpassword123");
    expect(getStoredToken()).toBe("jwt_test_token");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8000/api/v1/auth/login",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );

    setStoredToken(null);
    expect(getStoredToken()).toBeNull();
  });
});
