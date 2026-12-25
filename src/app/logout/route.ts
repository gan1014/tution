import { NextResponse } from "next/server";
import { logout } from "@/lib/actions/auth";

/** POST /logout — clears session (demo cookie or Supabase) and redirects. */
export async function POST() {
  try {
    await logout();
  } catch {
    /* redirect() throws — that's expected */
  }
  const res = NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"), { status: 303 });
  res.cookies.delete("tg_demo_session");
  return res;
}
