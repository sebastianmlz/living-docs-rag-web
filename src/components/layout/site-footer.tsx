"use client";

import { useLanguage } from "@/components/i18n/language-provider";
import { SwapText } from "@/components/i18n/swap-text";
import { REPO_URL } from "@/lib/i18n/locales";

export function SiteFooter() {
  const { dict } = useLanguage();

  return (
    <footer className="px-4 py-6 sm:px-6">
      <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-x-6 max-w-[68ch] xl:max-w-[calc(68ch+21rem)]">
        <p
          data-testid="disclaimer"
          className="text-sm leading-[1.4] text-muted-foreground"
        >
          <SwapText text={dict.footer.disclaimer} />
        </p>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center text-sm leading-[1.4] text-primary underline underline-offset-[0.2em] hover:decoration-2 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <SwapText text={dict.footer.sourceCode} />
        </a>
      </div>
    </footer>
  );
}
