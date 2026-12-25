import "server-only";
import type { DataRepo } from "@/lib/data/contract";
import { isDemoMode } from "@/lib/env";

/**
 * Repository factory.
 * - Production: Supabase env vars present → real database with RLS.
 * - Development preview: no env vars → clearly-labelled demo store.
 */
export { isDemoMode };

export async function getRepo(): Promise<DataRepo> {
  if (isDemoMode()) {
    const { DemoRepo } = await import("@/lib/data/demo-repo");
    return new DemoRepo();
  }
  const { SupabaseRepo } = await import("@/lib/data/supabase-repo");
  return new SupabaseRepo();
}
