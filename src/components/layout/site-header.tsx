"use client";

import { HistoryPanel } from "@/components/history/history-panel";
import { useLanguage } from "@/components/i18n/language-provider";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { HomeLink } from "@/components/layout/home-link";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SITE_NAME } from "@/lib/i18n/locales";

export function SiteHeader() {
  const { dict } = useLanguage();

  return (
    // El alto es fijo (h-19 / sm:h-21) porque el encabezado compacto de AskPanel se ubica en esta
    // misma fila con el mismo alto.
    <header className="flex h-19 items-center px-4 sm:h-21 sm:px-6">
      <div className="mx-auto flex w-full max-w-[68ch] items-center justify-between gap-4 xl:max-w-[calc(68ch+21rem)]">
        {/* Debajo de 1280px no hay lugar para los dos: con una pregunta en pantalla, el nombre
            le deja su lugar al encabezado compacto (AskPanel marca <html data-ask-active>). */}
        <HomeLink
          name={SITE_NAME}
          className="inline-flex min-h-9 items-center text-base font-semibold tracking-[-0.01em] text-foreground max-xl:in-data-ask-active:invisible"
        >
          {SITE_NAME}
        </HomeLink>
        <div className="flex items-center gap-1 sm:gap-3">
          <LanguageSwitcher />
          <HistoryPanel />
          <ThemeToggle
            toDark={dict.theme.toDark}
            toLight={dict.theme.toLight}
          />
        </div>
      </div>
    </header>
  );
}
