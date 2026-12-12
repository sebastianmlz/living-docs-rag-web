"use client";

import Link from "next/link";

import {
  LANG_COOKIE,
  type Locale,
  LOCALE_LABELS,
  LOCALES,
} from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";

const LANG_COOKIE_MAX_AGE = 31536000;
const LANG_TRANSITION_TYPES: string[] = ["lang-switch"];

function persistLocale(locale: Locale) {
  document.cookie = `${LANG_COOKIE}=${locale}; path=/; max-age=${LANG_COOKIE_MAX_AGE}; samesite=lax`;
}

type LanguageSwitcherProps = {
  currentLocale: Locale;
  navLabel: string;
};

export function LanguageSwitcher({
  currentLocale,
  navLabel,
}: LanguageSwitcherProps) {
  return (
    <nav aria-label={navLabel} className="flex items-center gap-1">
      {LOCALES.map((locale) => {
        const label = LOCALE_LABELS[locale];
        const isCurrent = locale === currentLocale;

        return (
          <Link
            key={locale}
            href={`/${locale}`}
            hrefLang={locale}
            lang={locale}
            aria-label={label.name}
            aria-current={isCurrent ? "page" : undefined}
            transitionTypes={LANG_TRANSITION_TYPES}
            onClick={() => persistLocale(locale)}
            className={cn(
              "inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors duration-[var(--duration-fast)]",
              isCurrent
                ? "text-foreground underline decoration-primary decoration-2 underline-offset-[6px]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label.short}
          </Link>
        );
      })}
    </nav>
  );
}
