import { LangSwap } from "@/components/i18n/lang-swap";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type SiteFooterProps = {
  dict: Dictionary;
};

export function SiteFooter({ dict }: SiteFooterProps) {
  return (
    <footer className="px-4 py-6 sm:px-6">
      <LangSwap name="lang-footer">
        <div className="mx-auto w-full max-w-[68ch] xl:max-w-[calc(68ch+21rem)]">
          <p
            data-testid="disclaimer"
            className="text-sm leading-[1.4] text-muted-foreground"
          >
            {dict.footer.disclaimer}
          </p>
        </div>
      </LangSwap>
    </footer>
  );
}
