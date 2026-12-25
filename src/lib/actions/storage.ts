"use server";

import { getSessionUser } from "@/lib/auth/session";
import { getRepo } from "@/lib/data";
import { isDemoMode } from "@/lib/env";
import { createSignedPrivateUrl, isSafeStoragePath } from "@/lib/storage/private";

/**
 * Generates a short-lived signed URL for a file in `tuition-private`.
 * Enforces workspace isolation and parent-child ownership.
 */
export async function getSignedFileUrlAction(path: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "auth.invalid" };

  if (isDemoMode()) {
    return { ok: false, error: "common.demoTag" };
  }

  if (!isSafeStoragePath(path, user.workspace_id)) {
    return { ok: false, error: "auth.invalid" };
  }

  // Parents can only access files under their linked children's folders or homework attachments
  if (user.role === "parent") {
    const parts = path.split("/");
    const category = parts[1];
    const ownerId = parts[2];
    if (category === "payment-proofs" || category === "homework-submissions") {
      const repo = await getRepo();
      const children = await repo.getMyChildren();
      if (!children.some((c) => c.id === ownerId)) {
        return { ok: false, error: "auth.invalid" };
      }
    }
  }

  const url = await createSignedPrivateUrl(path, 300);
  if (!url) return { ok: false, error: "common.error" };
  return { ok: true, url };
}
