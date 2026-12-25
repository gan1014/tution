"use client";

import { isDemoMode } from "@/lib/env";
import { useT } from "@/components/providers/i18n-provider";
import { FlaskConical } from "lucide-react";

/** Slim ribbon that makes demo mode impossible to miss. */
export function DemoBanner() {
  const t = useT();
  if (!isDemoMode()) return null;
  return (
    <div className="no-print flex items-center justify-center gap-2 bg-cocoa px-4 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-almond-light">
      <FlaskConical size={12} className="text-rose-soft" />
      {t("common.demoBanner")}
    </div>
  );
}
