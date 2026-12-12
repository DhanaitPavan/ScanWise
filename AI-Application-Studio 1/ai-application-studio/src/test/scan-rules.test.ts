import { describe, expect, it } from "vitest";
import { isValidGtin, canCompare, canCreateReminder } from "@/lib/scan-rules";
describe("ScanWise safety and contract rules", () => {
  it("ignores a barcode whose check digit fails", () => {
    expect(isValidGtin("4006381333931")).toBe(true);
    expect(isValidGtin("4006381333932")).toBe(false);
    expect(isValidGtin("123456789")).toBe(false);
  });
  it("compares only 2 to 5 variants", () => {
    expect(canCompare(1)).toBe(false);
    expect(canCompare(2)).toBe(true);
    expect(canCompare(5)).toBe(true);
    expect(canCompare(6)).toBe(false);
  });
  it("requires a user-confirmed expiry date", () => {
    expect(canCreateReminder("2027-04-15", false)).toBe(false);
    expect(canCreateReminder("2027-04-15", true)).toBe(true);
    expect(canCreateReminder("2027-02-30", true)).toBe(false);
  });
});