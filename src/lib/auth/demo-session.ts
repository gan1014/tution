import type { NextRequest } from "next/server";
import type { SessionUser } from "@/lib/types";
import { b64decode, b64encode } from "@/lib/utils";

/**
 * Demo-mode session cookie (httpOnly, set by server actions only).
 * Used ONLY when Supabase is not configured — clearly a development mode.
 */
export const DEMO_SESSION_COOKIE = "tg_demo_session";

export function readDemoSession(req: NextRequest): SessionUser | null {
  const raw = req.cookies.get(DEMO_SESSION_COOKIE)?.value;
  if (!raw) return null;
  const parsed = b64decode<SessionUser>(raw);
  if (!parsed || !parsed.id || !parsed.role) return null;
  return { ...parsed, demo: true };
}
