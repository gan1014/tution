"use client";

import { Logo } from "@/components/brand/logo";
import { createClient } from "@/lib/supabase/client";
import { ArrowRight, CheckCircle2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Status = "checking" | "missing" | "ready" | "done" | "error";

export function AcceptInviteClient() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("checking");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function init() {
      const sb = createClient();
      const params = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const code = params.get("code");
      const tokenHash = params.get("token_hash");
      const type = (params.get("type") ?? hash.get("type") ?? "invite") as "invite" | "signup" | "recovery" | "email";
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");

      try {
        if (code) {
          const { error } = await sb.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (tokenHash) {
          const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
          if (error) throw error;
        } else if (accessToken && refreshToken) {
          const { error } = await sb.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;
        }

        const { data } = await sb.auth.getSession();
        if (!active) return;
        if (data.session) {
          setStatus("ready");
        } else {
          setStatus("missing");
        }
      } catch (e) {
        if (!active) return;
        setErrorMsg(e instanceof Error ? e.message : "Invalid or expired invitation link.");
        setStatus("error");
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const sb = createClient();
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw error;
      setStatus("done");
      setTimeout(() => {
        router.replace("/parent");
        router.refresh();
      }, 800);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Could not set password.");
    } finally {
      setSaving(false);
    }
  };

  if (status === "checking") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center bg-blush">
        <Logo size="md" />
        <div className="surface-card max-w-sm p-6">
          <p className="text-sm text-cocoa-muted">Verifying your invitation…</p>
        </div>
      </main>
    );
  }

  if (status === "missing" || status === "error") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center bg-blush">
        <Logo size="md" />
        <div className="surface-card max-w-sm p-6">
          <h1 className="font-display text-xl font-semibold text-cocoa">
            {status === "error" ? "Invitation link expired" : "Invitation required"}
          </h1>
          <p className="mt-2 text-sm text-cocoa-muted">
            {errorMsg ??
              "This link must be opened from the invitation the teacher sent you. If you lost it, please ask the teacher to resend it."}
          </p>
          <a href="/login" className="btn-primary mt-5 inline-flex">
            Go to login
          </a>
        </div>
      </main>
    );
  }

  if (status === "done") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center bg-blush">
        <Logo size="md" />
        <div className="surface-card max-w-sm p-6">
          <CheckCircle2 className="mx-auto mb-3 text-rose-deep" size={32} />
          <h1 className="font-display text-xl font-semibold text-cocoa">Account activated</h1>
          <p className="mt-2 text-sm text-cocoa-muted">Redirecting to your parent portal…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 bg-blush">
      <Logo size="md" />
      <div className="surface-sheet w-full max-w-md p-6 sm:p-7">
        <h1 className="font-display text-xl font-semibold text-cocoa">Set your password</h1>
        <p className="mt-1 text-sm text-cocoa-muted">Choose a password to activate your parent account.</p>
        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div>
            <label className="field-label" htmlFor="invite-pw">Password</label>
            <div className="relative">
              <Lock size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted" />
              <input
                id="invite-pw"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="field pl-11"
              />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="invite-pw-confirm">Confirm password</label>
            <div className="relative">
              <Lock size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted" />
              <input
                id="invite-pw-confirm"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Re-enter password"
                className="field pl-11"
              />
            </div>
          </div>
          {errorMsg && (
            <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa" role="alert">
              {errorMsg}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving ? "Activating…" : "Activate account"}
            <ArrowRight size={17} />
          </button>
        </form>
      </div>
    </main>
  );
}
