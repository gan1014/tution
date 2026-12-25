"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isDemoMode } from "@/lib/env";
import { clearDemoSession, getSessionUser, setDemoSession } from "@/lib/auth/session";
import { createServerClient } from "@/lib/supabase/server";
import { DEMO_SESSION_COOKIE } from "@/lib/auth/demo-session";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const demoAccounts = {
  teacher: {
    id: "tch_demo_0001",
    role: "teacher" as const,
    full_name: "Meena Krishnan",
    workspace_id: "ws_demo_0001",
    locale: "en" as const,
  },
  parent: {
    id: "par_demo_0001",
    role: "parent" as const,
    full_name: "Lakshmi Ramesh",
    workspace_id: "ws_demo_0001",
    locale: "en" as const,
  },
};

/** Demo-mode role entry (development only, clearly labelled in UI). */
export async function demoLogin(role: "teacher" | "parent") {
  if (!isDemoMode()) throw new Error("Demo login disabled in production mode");
  await setDemoSession(demoAccounts[role]);
  redirect(role === "teacher" ? "/teacher" : "/parent");
}

/** Email + password sign-in (Supabase Auth). */
export async function login(_prev: unknown, formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { ok: false as const, error: "auth.invalid" };

  if (isDemoMode()) {
    return { ok: false as const, error: "auth.demoNote" };
  }

  const sb = await createServerClient();
  const { data: authData, error } = await sb.auth.signInWithPassword(parsed.data);
  if (error || !authData.user) return { ok: false as const, error: "auth.invalid" };

  const { data: profile } = await sb
    .from("tuition_profiles")
    .select("role,is_active")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (!profile || !profile.role || profile.is_active === false) {
    await sb.auth.signOut();
    return { ok: false as const, error: "auth.invalid" };
  }

  const defaultHome = profile.role === "parent" ? "/parent" : "/teacher";
  const next = String(formData.get("next") ?? "");
  const allowedNext = next.startsWith(`/${profile.role}`) ? next : defaultHome;
  redirect(allowedNext);
}

export async function logout() {
  if (isDemoMode()) {
    await clearDemoSession();
  } else {
    const sb = await createServerClient();
    await sb.auth.signOut();
  }
  redirect("/login");
}

/** Password recovery (Supabase Auth). */
export async function sendPasswordReset(_prev: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "");
  if (!z.string().email().safeParse(email).success) return { ok: false as const, error: "auth.invalid" };
  if (isDemoMode()) return { ok: false as const, error: "auth.demoNote" };

  const sb = await createServerClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  await sb.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/login?mode=recovery`,
  });
  return { ok: true as const };
}

/** Locale preference (non-sensitive cookie). */
export async function setLocaleAction(locale: "en" | "ta") {
  const { cookies } = await import("next/headers");
  const jar = await cookies();
  jar.set("tg_locale", locale === "ta" ? "ta" : "en", { path: "/", maxAge: 31536000, sameSite: "lax" });
}
