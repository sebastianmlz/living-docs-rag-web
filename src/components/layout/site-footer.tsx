"use client";

import { useLanguage } from "@/components/i18n/language-provider";

export function SiteFooter() {
  const { dict } = useLanguage();

  return (
    <footer className="px-4 py-6 sm:px-6">
      <div className="mx-auto w-full max-w-[68ch] xl:max-w-[calc(68ch+21rem)]">
        <p
          data-testid="disclaimer"
          className="text-sm leading-[1.4] text-muted-foreground"
        >
          {dict.footer.disclaimer}
        </p>
      </div>
    </footer>
  );
}
