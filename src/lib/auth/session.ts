import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/env";
import { DEMO_SESSION_COOKIE } from "@/lib/auth/demo-session";
import { b64decode, b64encode } from "@/lib/utils";
import type { Locale, SessionUser } from "@/lib/types";

/** Resolves the authenticated user for server components/actions. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();

  if (isDemoMode()) {
    const raw = jar.get(DEMO_SESSION_COOKIE)?.value;
    if (!raw) return null;
    const parsed = b64decode<SessionUser>(raw);
    if (!parsed?.id || !parsed?.role) return null;
    return { ...parsed, demo: true };
  }

  const sb = await createServerClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile } = await sb
    .from("tuition_profiles")
    .select("role,full_name,workspace_id,locale,phone,is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || !profile.role || profile.is_active === false) return null;
  return {
    id: user.id,
    role: profile.role,
    full_name: profile.full_name,
    workspace_id: profile.workspace_id,
    locale: (profile.locale as Locale) ?? "en",
    phone: profile.phone ?? null,
  };
}

export async function requireUser(role: "teacher" | "parent"): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) throw new RedirectError("/login");
  if (u.role !== role) throw new RedirectError(role === "teacher" ? "/teacher" : "/parent");
  return u;
}

/** Lightweight redirect signal for server components. */
export class RedirectError extends Error {
  constructor(public location: string) {
    super(`redirect:${location}`);
  }
}

export async function setDemoSession(user: SessionUser): Promise<void> {
  const jar = await cookies();
  jar.set(DEMO_SESSION_COOKIE, b64encode({ ...user, demo: true }), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production" && (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https"),
  });
}

export async function clearDemoSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(DEMO_SESSION_COOKIE);
}

/** Locale preference cookie (non-sensitive). */
export async function getLocale(): Promise<Locale> {
  const jar = await cookies();
  const v = jar.get("tg_locale")?.value;
  return v === "ta" ? "ta" : "en";
}
