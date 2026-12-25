"use client";

import { useI18n } from "@/components/providers/i18n-provider";
import { Avatar, Badge, SectionHeader } from "@/components/ui/primitives";
import { Toast } from "@/components/ui/sheet";
import { setLocaleAction } from "@/lib/actions/auth";
import { useState } from "react";
import { Globe, Info, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import Link from "next/link";

export function SettingsClient({
  user,
  demo,
}: {
  user: { full_name: string; role: "teacher" | "parent"; locale: "en" | "ta"; phone: string | null };
  demo: boolean;
}) {
  const { t, locale, setLocale } = useI18n();
  const [toast, setToast] = useState<string | null>(null);

  const switchLocale = async (l: "en" | "ta") => {
    setLocale(l);
    await setLocaleAction(l);
    setToast("common.language");
  };

  return (
    <div className="space-y-5">
      <SectionHeader title={t("set.title")} />

      {/* Profile */}
      <section className="surface-card flex items-center gap-4 p-5">
        <Avatar name={user.full_name} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-cocoa">{user.full_name}</p>
          <p className="text-sm text-cocoa-muted">{user.phone ?? ""}</p>
          <div className="mt-1.5">
            <Badge tone="rose">{t(user.role === "teacher" ? "auth.teacherLogin" : "auth.parentLogin")}</Badge>
            {demo && <Badge tone="almond" className="ml-1.5">{t("common.demoTag")}</Badge>}
          </div>
        </div>
      </section>

      {/* Language */}
      <section className="surface-card p-5">
        <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-cocoa">
          <Globe size={18} /> {t("set.language")}
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {(["en", "ta"] as const).map((l) => (
            <button
              key={l}
              onClick={() => switchLocale(l)}
              className={
                locale === l
                  ? "btn-primary w-full"
                  : "btn-ghost w-full"
              }
              aria-pressed={locale === l}
            >
              {l === "en" ? "English" : "தமிழ்"}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-cocoa-muted">
          Navigation, buttons, statuses and parent-facing information translate fully. Data records (names, subjects you typed) stay as entered.
        </p>
      </section>

      {/* Install PWA */}
      <section className="surface-card p-5">
        <h3 className="mb-2 flex items-center gap-2 font-display text-lg font-semibold text-cocoa">
          <Smartphone size={18} /> Install app
        </h3>
        <p className="text-sm leading-relaxed text-cocoa-soft">
          Open this site in your phone browser and choose <b>Add to Home Screen</b> — The Girls installs like a normal app with its own icon, full-screen display and offline fallback.
        </p>
      </section>

      {/* Security note */}
      <section className="rounded-card border border-white/60 bg-blush/50 p-5">
        <h3 className="mb-2 flex items-center gap-2 font-display text-lg font-semibold text-cocoa">
          <ShieldCheck size={18} /> Security
        </h3>
        <ul className="space-y-1.5 text-sm text-cocoa-soft">
          <li>• Two roles only — teacher and parent. No student login exists.</li>
          <li>• Parents see only children linked to their account.</li>
          <li>• Database rules (Row Level Security) enforce access server-side.</li>
          <li>• Payment proofs and homework files are stored privately.</li>
        </ul>
      </section>

      <section className="surface-card p-5">
        <h3 className="mb-2 flex items-center gap-2 font-display text-lg font-semibold text-cocoa">
          <Info size={18} /> {t("set.about")}
        </h3>
        <p className="text-sm text-cocoa-soft">
          The Girls — tuition, made effortless. Version 1.0.
          {demo && " Running in development demo mode: sample data, no production records."}
        </p>
      </section>

      <form action="/logout" method="post">
        <button className="btn-outline w-full text-cocoa">
          <LogOut size={16} /> {t("common.logout")}
        </button>
      </form>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
      <div className="h-4" />
    </div>
  );
}
