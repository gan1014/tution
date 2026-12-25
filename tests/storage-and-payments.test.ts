import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { isSafeStoragePath, sanitizeFileName, validatePrivateFile } from "@/lib/storage/private";

describe("private storage validation & path safety", () => {
  it("sanitizes filenames and strips traversal", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("..hidden file (1).png")).toBe("hidden_file__1_.png");
  });

  it("validates workspace-scoped storage paths", () => {
    const ws = "11111111-1111-1111-1111-111111111111";
    expect(isSafeStoragePath(`${ws}/payment-proofs/stu_1/receipt.png`, ws)).toBe(true);
    expect(isSafeStoragePath(`${ws}/../other/receipt.png`, ws)).toBe(false);
    expect(isSafeStoragePath("other-ws/payment-proofs/stu_1/receipt.png", ws)).toBe(false);
    expect(isSafeStoragePath("/abs/path.png", ws)).toBe(false);
  });

  it("accepts valid JPG, PNG, WebP, and PDF under 10 MB", () => {
    const valid = new File([new Uint8Array([1, 2, 3])], "proof.pdf", { type: "application/pdf" });
    expect(validatePrivateFile(valid)).toBeNull();
    const img = new File([new Uint8Array([1, 2, 3])], "proof.webp", { type: "image/webp" });
    expect(validatePrivateFile(img)).toBeNull();
  });

  it("rejects unsupported mime types and oversized files", () => {
    const badType = new File([new Uint8Array([1, 2, 3])], "script.exe", { type: "application/x-msdownload" });
    expect(validatePrivateFile(badType)).toMatch(/JPG, PNG, WebP, or PDF/i);

    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "huge.png", { type: "image/png" });
    expect(validatePrivateFile(big)).toMatch(/10 MB/i);
  });
});

describe("tuition_ namespace & RPC enforcement", () => {
  const root = path.resolve(__dirname, "..");
  const repoSrc = readFileSync(path.join(root, "src/lib/data/supabase-repo.ts"), "utf8");
  const sessionSrc = readFileSync(path.join(root, "src/lib/auth/session.ts"), "utf8");
  const mwSrc = readFileSync(path.join(root, "src/middleware.ts"), "utf8");

  it("uses tuition_submit_parent_payment, tuition_teacher_record_offline_payment, and tuition_teacher_review_payment", () => {
    expect(repoSrc).toContain('rpc("tuition_submit_parent_payment"');
    expect(repoSrc).toContain('rpc("tuition_teacher_record_offline_payment"');
    expect(repoSrc).toContain('rpc("tuition_teacher_review_payment"');
    expect(repoSrc).not.toContain('rpc("verify_payment"');
    expect(repoSrc).not.toContain('rpc("generate_monthly_fees"');
  });

  it("auth and middleware query tuition_profiles and enforce is_active", () => {
    expect(sessionSrc).toContain('"tuition_profiles"');
    expect(sessionSrc).toContain("is_active");
    expect(mwSrc).toContain('"tuition_profiles"');
    expect(mwSrc).toContain("is_active");
  });
});
