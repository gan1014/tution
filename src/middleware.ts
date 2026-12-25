import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isDemoMode } from "@/lib/env";
import { readDemoSession } from "@/lib/auth/demo-session";

/**
 * Route protection.
 * - Demo mode: httpOnly demo cookie decides the role.
 * - Production: Supabase auth cookie + role check on /teacher & /parent.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // ---- Demo mode ----
  if (isDemoMode()) {
    const session = readDemoSession(request);
    const path = request.nextUrl.pathname;
    const needsAuth = path.startsWith("/teacher") || path.startsWith("/parent");
    const isAuthPage = path === "/login" || path.startsWith("/login");

    if (needsAuth && !session) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", path);
      return NextResponse.redirect(url);
    }
    if (needsAuth && session) {
      const expected = path.startsWith("/teacher") ? "teacher" : "parent";
      if (session.role !== expected) {
        const url = request.nextUrl.clone();
        url.pathname = session.role === "teacher" ? "/teacher" : "/parent";
        url.search = "";
        return NextResponse.redirect(url);
      }
    }
    if (isAuthPage && session) {
      const url = request.nextUrl.clone();
      url.pathname = session.role === "teacher" ? "/teacher" : "/parent";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return response;
  }

  // ---- Production (Supabase) ----
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options as Parameters<typeof response.cookies.set>[2])
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const needsAuth = path.startsWith("/teacher") || path.startsWith("/parent");
  const isAuthPage = path === "/login" || path.startsWith("/login");

  if (needsAuth && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if (user) {
    const { data: profile } = await supabase.from("tuition_profiles").select("role,is_active").eq("id", user.id).maybeSingle();
    if (!profile || profile.is_active === false) {
      await supabase.auth.signOut();
      if (needsAuth) {
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        url.search = "";
        const redirectResponse = NextResponse.redirect(url);
        response.cookies.getAll().forEach((c) => redirectResponse.cookies.set(c));
        return redirectResponse;
      }
      return response;
    }
    const role = profile?.role;
    if (needsAuth && role) {
      const expected = path.startsWith("/teacher") ? "teacher" : "parent";
      if (role !== expected) {
        const url = request.nextUrl.clone();
        url.pathname = role === "teacher" ? "/teacher" : "/parent";
        url.search = "";
        return NextResponse.redirect(url);
      }
    }
    if (isAuthPage) {
      const url = request.nextUrl.clone();
      url.pathname = role === "parent" ? "/parent" : "/teacher";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return response;
}

/** Next.js entry point — name must be `middleware` (or default). */
export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons/|fonts/|api/).*)"],
};
