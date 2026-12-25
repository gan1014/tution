"use client";

import { useCallback, useState } from "react";

/** Loose result shape shared by every server action. */
export interface ActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  invite_url?: string;
  created?: number;
}

/**
 * Form action helper with a SYNCHRONOUS result:
 *   const { submit, pending, error } = useFormAction(myServerAction);
 *   const res = await submit(formData);
 *   if (res.ok) { …close sheet, toast, refresh… }
 *
 * Calls the server action directly (supported from client components) so
 * callers get the real result back — unlike useActionState's dispatch,
 * which returns void.
 */
export function useFormAction<S extends ActionResult>(
  action: (prev: unknown, formData: FormData) => Promise<S>
) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (formData: FormData): Promise<S> => {
      setPending(true);
      setError(null);
      try {
        const res = await action(null, formData);
        if (!res.ok && res.error) setError(res.error);
        return res;
      } catch (e) {
        const digest = (e as { digest?: string } | null)?.digest;
        if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
          throw e;
        }
        const msg = e instanceof Error ? e.message : "common.submit";
        setError(msg);
        throw e;
      } finally {
        setPending(false);
      }
    },
    [action]
  );

  return { submit, pending, error, setError };
}
