"use client";

import { useI18n } from "@/components/providers/i18n-provider";

/** Time-aware greeting — server passes the display name. */
export function DashboardGreeting({ name }: { name: string }) {
  const { t, locale } = useI18n();
  const hour = new Date().getHours();
  const key = hour < 17 ? "dash.greeting" : "dash.greetingEvening";
  const firstName = name.split(" ")[0];
  const greeting = t(key);
  return (
    <span>
      {greeting}, {firstName} <span className="text-rose-soft">♥</span>
      {locale === "ta" && <span className="sr-only"> Tamil interface</span>}
    </span>
  );
}
