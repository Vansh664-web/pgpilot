import { describe, expect, it } from "vitest";
import { inr, initials, monthLabel, shortDate } from "@/lib/format";
import { inr as mobileInr, shortDate as mobileShortDate } from "../../mobile/lib/format";

describe("web formatting", () => {
  it("formats rupees the Indian way, without paise", () => {
    expect(inr(7500)).toBe("₹7,500");
    expect(inr(1234567)).toBe("₹12,34,567");
    expect(inr(null)).toBe("₹0");
  });

  it("formats short dates and month labels", () => {
    expect(shortDate("2026-12-05")).toContain("Dec 2026");
    expect(shortDate(null)).toBe("—");
    expect(monthLabel("2026-12-01")).toBe("December 2026");
  });

  it("builds initials from at most two names", () => {
    expect(initials("Rahul Sharma")).toBe("RS");
    expect(initials("Neha")).toBe("N");
    expect(initials("  Vikas   Yadav  ")).toBe("VY");
    expect(initials("")).toBe("");
  });
});

describe("mobile formatting parity", () => {
  it("formats the same rupee values", () => {
    expect(mobileInr(7500)).toBe("₹7,500");
    expect(mobileInr(0)).toBe("₹0");
  });

  it("formats the same short dates", () => {
    expect(mobileShortDate("2026-12-05")).toContain("Dec 2026");
    expect(mobileShortDate("")).toBe("—");
  });
});
