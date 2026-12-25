import { describe, it, expect } from "vitest";
import { en, ta } from "@/lib/i18n";

describe("i18n dictionaries", () => {
  it("exposes every English key in Tamil", () => {
    const enKeys = Object.keys(en);
    const missing = enKeys.filter((k) => !(k in ta));
    expect(missing, `Missing Tamil translations: ${missing.join(", ")}`).toEqual([]);
  });

  it("has no extra Tamil keys that English lacks", () => {
    const extra = Object.keys(ta).filter((k) => !(k in en));
    expect(extra, `Extra Tamil keys: ${extra.join(", ")}`).toEqual([]);
  });

  it("no translation is empty", () => {
    for (const [k, v] of Object.entries(en)) expect(v, `en.${k} empty`).not.toBe("");
    for (const [k, v] of Object.entries(ta)) expect(v, `ta.${k} empty`).not.toBe("");
  });

  it("keeps essential UI keys present (nav, auth, statuses)", () => {
    const essential = [
      "nav.dashboard", "nav.students", "nav.attendance", "nav.homework", "nav.fees",
      "auth.signIn", "auth.email", "auth.password",
      "att.present", "att.absent", "att.late", "att.leave",
      "fees.paidStatus", "fees.pendingStatus", "fees.overdueStatus",
      "hw.submitted", "hw.overdue", "leave.approved", "leave.rejected",
    ];
    for (const key of essential) {
      expect(en, `en missing ${key}`).toHaveProperty(key);
      expect(ta, `ta missing ${key}`).toHaveProperty(key);
    }
  });

  it("Tamil strings are actually Tamil script where expected", () => {
    // Navigation labels must be in Tamil script, not copied English
    expect(ta["nav.students"]).toMatch(/[\u0B80-\u0BFF]/);
    expect(ta["att.present"]).toMatch(/[\u0B80-\u0BFF]/);
    expect(ta["auth.signIn"]).toMatch(/[\u0B80-\u0BFF]/);
  });
});
