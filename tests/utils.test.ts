import { describe, it, expect } from "vitest";
import {
  inr,
  pct,
  levelValue,
  LEVEL_ORDER,
  whatsappLink,
  initials,
  b64encode,
  b64decode,
  formatDate,
  todayISO,
} from "@/lib/utils";

describe("formatting utils", () => {
  it("formats INR with Indian grouping", () => {
    expect(inr(2500)).toBe("₹2,500");
    expect(inr(100000)).toBe("₹1,00,000");
  });

  it("computes percentages safely", () => {
    expect(pct(3, 4)).toBe(75);
    expect(pct(0, 0)).toBeNull();
  });

  it("levels map to increasing progress", () => {
    const values = LEVEL_ORDER.map(levelValue);
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(levelValue("mastered")).toBe(1);
    expect(levelValue("not_started")).toBe(0.2);
  });

  it("builds safe wa.me links with encoded text", () => {
    const link = whatsappLink("+91 98765 43210", "Fee due ₹2,500 & counting!");
    expect(link).toBe("https://wa.me/919876543210?text=Fee%20due%20%E2%82%B92%2C500%20%26%20counting!");
    // never invent a number
    expect(whatsappLink(undefined, "hi")).toBeNull();
    expect(whatsappLink("", "hi")).toBeNull();
  });

  it("initials from names", () => {
    expect(initials("Aarathi Ramesh")).toBe("AR");
    expect(initials("  single ")).toBe("S");
  });

  it("base64 round-trip for demo session cookie", () => {
    const obj = { id: "x", role: "teacher" as const, n: 42 };
    expect(b64decode(b64encode(obj))).toEqual(obj);
    expect(b64decode("!!!not-base64!!!")).toBeNull();
  });

  it("formats dates and today", () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatDate("2026-12-20")).toContain("2026");
    expect(formatDate("")).toBe("—");
    expect(formatDate("garbage")).toBe("garbage");
  });
});
