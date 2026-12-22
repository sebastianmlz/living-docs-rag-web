"use client";

import { useLanguage } from "@/components/i18n/language-provider";
import { LOCALE_LABELS, LOCALES } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";

export function LanguageSwitcher() {
  const { lang, dict, selectLanguage } = useLanguage();

  return (
    <div
      role="group"
      aria-label={dict.header.languageNav}
      className="flex items-center gap-1"
    >
      {LOCALES.map((locale) => {
        const label = LOCALE_LABELS[locale];
        const isCurrent = locale === lang;

        return (
          <button
            key={locale}
            type="button"
            lang={locale}
            // Incluye el texto visible: quien usa control por voz dice lo que ve ("ES").
            aria-label={`${label.short}, ${label.name}`}
            aria-pressed={isCurrent}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              selectLanguage(locale);
            }}
            className={cn(
              "inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors duration-[var(--duration-fast)] motion-reduce:transition-none",
              isCurrent
                ? "text-foreground underline decoration-primary decoration-2 underline-offset-[6px]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label.short}
          </button>
        );
      })}
    </div>
  );
}
