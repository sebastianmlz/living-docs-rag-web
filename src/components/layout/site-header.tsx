import { LangSwap } from "@/components/i18n/lang-swap";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { type Locale, SITE_NAME } from "@/lib/i18n/locales";

type SiteHeaderProps = {
  lang: Locale;
  dict: Dictionary;
};

export function SiteHeader({ lang, dict }: SiteHeaderProps) {
  return (
    // El alto es fijo (h-19 / sm:h-21) porque el encabezado compacto de AskPanel se ubica en esta
    // misma fila con el mismo alto.
    <header className="flex h-19 items-center px-4 sm:h-21 sm:px-6">
      <div className="mx-auto flex w-full max-w-[68ch] items-center justify-between gap-4 xl:max-w-[calc(68ch+21rem)]">
        {/* Debajo de 1280px no hay lugar para los dos: con una pregunta en pantalla, el nombre
            le deja su lugar al encabezado compacto (AskPanel marca <html data-ask-active>). */}
        <p className="text-base font-semibold tracking-[-0.01em] text-foreground max-xl:in-data-ask-active:invisible">
          {SITE_NAME}
        </p>
        <LangSwap name="lang-header">
          <div className="flex items-center gap-3">
            <LanguageSwitcher
              currentLocale={lang}
              navLabel={dict.header.languageNav}
            />
            <ThemeToggle
              toDark={dict.theme.toDark}
              toLight={dict.theme.toLight}
            />
          </div>
        </LangSwap>
      </div>
    </header>
  );
}
