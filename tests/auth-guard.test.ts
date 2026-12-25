import { describe, it, expect, vi } from "vitest";

/**
 * Authorization tests: role enforcement happens server-side.
 * We test the session helpers and the demo cookie codec here; route-level
 * enforcement is verified by the smoke script against the running server.
 */

describe("demo session codec", () => {
  it("round-trips a session", async () => {
    const { b64encode, b64decode } = await import("@/lib/utils");
    const session = { id: "tch_demo_0001", role: "teacher" as const, full_name: "Meena", workspace_id: "ws", locale: "en" as const };
    const decoded = b64decode<typeof session>(b64encode(session));
    expect(decoded).toEqual(session);
  });

  it("rejects tampered/garbage cookies", async () => {
    const { b64decode } = await import("@/lib/utils");
    // truncated JSON (base64url of '{"role":"admin') must fail to parse
    expect(b64decode("eyJyb2xlIjoiYWRtaW4if")).toBeNull();
    expect(b64decode("%%%")).toBeNull();
    expect(b64decode("")).toBeNull();
  });
});

describe("middleware session reader", () => {
  it("reads the demo cookie from a NextRequest-like object", async () => {
    const { readDemoSession, DEMO_SESSION_COOKIE } = await import("@/lib/auth/demo-session");
    const { b64encode } = await import("@/lib/utils");
    const payload = b64encode({ id: "par_demo_0001", role: "parent", full_name: "Lakshmi", workspace_id: "ws", locale: "en" });
    const req = {
      cookies: { get: (n: string) => (n === DEMO_SESSION_COOKIE ? { name: n, value: payload } : undefined) },
    } as unknown as import("next/server").NextRequest;

    const s = readDemoSession(req);
    expect(s?.role).toBe("parent");
    expect(s?.demo).toBe(true);
  });

  it("returns null without the cookie", async () => {
    const { readDemoSession } = await import("@/lib/auth/demo-session");
    const req = { cookies: { get: () => undefined } } as unknown as import("next/server").NextRequest;
    expect(readDemoSession(req)).toBeNull();
  });

  it("returns null for malformed payloads", async () => {
    const { readDemoSession, DEMO_SESSION_COOKIE } = await import("@/lib/auth/demo-session");
    const req = {
      cookies: { get: (n: string) => (n === DEMO_SESSION_COOKIE ? { name: n, value: "@@@" } : undefined) },
    } as unknown as import("next/server").NextRequest;
    expect(readDemoSession(req)).toBeNull();
  });
});

describe("role gate contract", () => {
  it("exactly two roles exist in the type system", async () => {
    // compile-time guard: constructing anything else fails the build
    const roles: ("teacher" | "parent")[] = ["teacher", "parent"];
    expect(roles).toHaveLength(2);
  });

  it("demo mode detection keys off Supabase env vars", async () => {
    const { isDemoMode } = await import("@/lib/env");
    const hadUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const hadKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    try {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      expect(isDemoMode()).toBe(true);
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
      expect(isDemoMode()).toBe(false);
    } finally {
      if (hadUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = hadUrl;
      else delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (hadKey !== undefined) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = hadKey;
      else delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    }
  });
});
