import { AcceptInviteClient } from "@/components/features/accept-invite-client";
import { isDemoMode } from "@/lib/env";
import { redirect } from "next/navigation";

export const metadata = { title: "Accept invitation" };

/**
 * Parent account activation.
 * Exchanges Supabase invite tokens (?code=, ?token_hash=, or #access_token=)
 * and lets the invited parent set their password.
 */
export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  if (isDemoMode()) {
    const { token } = await searchParams;
    if (token) redirect("/login");
  }
  return <AcceptInviteClient />;
}
