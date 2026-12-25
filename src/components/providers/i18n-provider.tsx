"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { dictionaries, en, type TranslationKey } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

interface I18nCtx {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string) => string;
}

const Ctx = createContext<I18nCtx | null>(null);

export function I18nProvider({ initialLocale, children }: { initialLocale: Locale; children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    // Non-sensitive UI preference cookie
    document.cookie = `tg_locale=${l};path=/;max-age=31536000;samesite=lax`;
    document.documentElement.lang = l;
  }, []);

  const t = useCallback(
    (key: string) => {
      const dict = dictionaries[locale] ?? en;
      return (dict as Record<string, string>)[key] ?? (en as Record<string, string>)[key] ?? key;
    },
    [locale]
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}

/** Convenience: just the translate function. */
export function useT() {
  return useI18n().t;
}

export type { TranslationKey };
