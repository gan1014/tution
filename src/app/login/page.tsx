"use client";

import { Logo, Flourish } from "@/components/brand/logo";
import { useT } from "@/components/providers/i18n-provider";
import { Heart, Sparkle } from "@/components/ui/primitives";
import { demoLogin, login, sendPasswordReset } from "@/lib/actions/auth";
import { isDemoMode } from "@/lib/env";
import { cn } from "@/lib/utils";

import { ArrowRight, KeyRound, Mail, Lock, ShieldCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useFormAction } from "@/lib/hooks/use-form-action";
import { createClient } from "@/lib/supabase/client";

function NextInput() {
  const params = useSearchParams();
  return <input type="hidden" name="next" value={params.get("next") ?? ""} />;
}

export default function LoginPage() {
  const t = useT();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "reset" | "update-password">("login");
  const { submit: loginSubmit, pending: loginPending, error: loginError } = useFormAction(login);
  const { submit: resetSubmit, pending: resetPending, error: resetError, setError: resetSetError } =
    useFormAction(sendPasswordReset);
  const [resetSent, setResetSent] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaved, setPwSaved] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    if (isDemoMode()) return;
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const isRecovery = params.get("mode") === "recovery" || params.get("type") === "recovery" || hash.get("type") === "recovery";
    const code = params.get("code");
    const tokenHash = params.get("token_hash");
    const accessToken = hash.get("access_token");
    const refreshToken = hash.get("refresh_token");

    if (!isRecovery && !code && !tokenHash && !accessToken) return;

    const sb = createClient();
    (async () => {
      try {
        if (code) {
          const { error } = await sb.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (tokenHash) {
          const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
          if (error) throw error;
        } else if (accessToken && refreshToken) {
          const { error } = await sb.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;
        }
        const { data } = await sb.auth.getSession();
        if (data.session && isRecovery) {
          setMode("update-password");
        }
      } catch (e) {
        setPwError(e instanceof Error ? e.message : "Invalid or expired recovery link.");
        setMode("update-password");
      }
    })();
  }, []);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-blush">
      {/* Decorative blobs + flourish — from the reference art */}
      <div className="pointer-events-none absolute -right-16 -top-14 size-64 rounded-full bg-white/45" />
      <div className="pointer-events-none absolute right-20 top-40 size-20 rounded-full bg-white/35" />
      <div className="pointer-events-none absolute -left-10 top-56 size-28 rounded-full bg-blush-deep/40" />
      <Flourish className="absolute left-0 top-24 w-[110%] opacity-70" />
      <Sparkle className="left-[18%] top-36 text-white" size={26} />
      <Sparkle className="right-[22%] top-[42%] text-white/90" size={18} />

      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
        <div className="mb-8 text-center">
          <div className="mb-5 inline-flex">
            <Logo size="lg" />
          </div>
          <p className="font-display text-lg italic text-cocoa-soft">{t("brandTag")}</p>
          <p className="mt-1 text-sm text-cocoa-muted">{mode === "login" ? t("auth.subtitle") : t("auth.resetSend")}</p>
        </div>

        <div className="surface-sheet p-6 sm:p-7 animate-sheet-up">
          {mode === "login" ? (
            <form
              action={async (fd) => {
                await loginSubmit(fd);
              }}
              className="space-y-4"
            >
              <Suspense fallback={<input type="hidden" name="next" value="" />}>
                <NextInput />
              </Suspense>
              <div>
                <label className="field-label" htmlFor="email">{t("auth.email")}</label>
                <div className="relative">
                  <Mail size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted" />
                  <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="field pl-11" />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="password">{t("auth.password")}</label>
                <div className="relative">
                  <Lock size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted" />
                  <input id="password" name="password" type="password" required minLength={6} autoComplete="current-password" placeholder="••••••••" className="field pl-11" />
                </div>
              </div>

              {loginError && (
                <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa" role="alert">
                  {t(loginError)}
                </p>
              )}

              <button className="btn-primary w-full" disabled={loginPending}>
                {loginPending ? t("auth.signingIn") : t("auth.signIn")}
                <ArrowRight size={17} />
              </button>

              <div className="flex items-center justify-between text-xs">
                <button type="button" onClick={() => setMode("reset")} className="font-semibold text-cocoa-soft hover:text-cocoa">
                  {t("auth.forgot")}
                </button>
                <span className="flex items-center gap-1 text-cocoa-muted">
                  <ShieldCheck size={13} /> {t("auth.noAccount")}
                </span>
              </div>
            </form>
          ) : mode === "reset" ? (
            <form
              action={async (fd) => {
                resetSetError(null);
                setResetSent(false);
                const res = await resetSubmit(fd);
                if (res.ok) setResetSent(true);
              }}
              className="space-y-4"
            >
              <div>
                <label className="field-label" htmlFor="reset-email">{t("auth.email")}</label>
                <input id="reset-email" name="email" type="email" required placeholder="you@example.com" className="field" />
              </div>
              {resetSent && (
                <p className="rounded-pill bg-blush px-4 py-2.5 text-sm font-medium text-cocoa" role="status">
                  {t("auth.resetSent")}
                </p>
              )}
              {resetError && (
                <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa" role="alert">
                  {t(resetError)}
                </p>
              )}
              <button className="btn-primary w-full" disabled={resetPending}>
                <KeyRound size={17} />
                {t("auth.resetSend")}
              </button>
              <button type="button" onClick={() => setMode("login")} className="w-full text-center text-xs font-semibold text-cocoa-soft">
                ← {t("auth.signIn")}
              </button>
            </form>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPwError(null);
                if (newPassword.length < 6) {
                  setPwError("Password must be at least 6 characters.");
                  return;
                }
                if (newPassword !== confirmPassword) {
                  setPwError("Passwords do not match.");
                  return;
                }
                setPwSaving(true);
                try {
                  const sb = createClient();
                  const { error } = await sb.auth.updateUser({ password: newPassword });
                  if (error) throw error;
                  setPwSaved(true);
                  setTimeout(() => {
                    router.replace("/teacher");
                    router.refresh();
                  }, 700);
                } catch (err) {
                  setPwError(err instanceof Error ? err.message : "Could not update password.");
                } finally {
                  setPwSaving(false);
                }
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="field-label" htmlFor="new-password">New password</label>
                <div className="relative">
                  <Lock size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted" />
                  <input
                    id="new-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="field pl-11"
                  />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="confirm-password">Confirm password</label>
                <div className="relative">
                  <Lock size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted" />
                  <input
                    id="confirm-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="field pl-11"
                  />
                </div>
              </div>
              {pwSaved && (
                <p className="rounded-pill bg-blush px-4 py-2.5 text-sm font-medium text-cocoa" role="status">
                  Password updated! Redirecting…
                </p>
              )}
              {pwError && (
                <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa" role="alert">
                  {pwError}
                </p>
              )}
              <button type="submit" className="btn-primary w-full" disabled={pwSaving}>
                {pwSaving ? t("common.saving") : "Update password"}
                <ArrowRight size={17} />
              </button>
              <button type="button" onClick={() => setMode("login")} className="w-full text-center text-xs font-semibold text-cocoa-soft">
                ← {t("auth.signIn")}
              </button>
            </form>
          )}

          {isDemoMode() && (
            <div className="mt-6 border-t border-white/60 pt-5">
              <p className="mb-3 flex items-center justify-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-cocoa-muted">
                <Heart size={11} className="text-rose" />
                {t("common.demoTag")} · development only
              </p>
              <div className="grid gap-2.5">
                <button onClick={() => demoLogin("teacher")} className="btn-secondary w-full">
                  {t("auth.demoTeacher")}
                </button>
                <button onClick={() => demoLogin("parent")} className="btn-ghost w-full">
                  {t("auth.demoParent")}
                </button>
              </div>
              <p className="mt-3 text-center text-[0.7rem] leading-relaxed text-cocoa-muted">{t("auth.demoNote")}</p>
            </div>
          )}
        </div>

        <p className={cn("mt-6 text-center text-[0.7rem] text-cocoa-muted")}>
          The Girls · {t("brandTag")}
        </p>
      </main>
    </div>
  );
}
