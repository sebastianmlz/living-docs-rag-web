import { ApiVersion } from "@/components/api-version";
import { LangSwap } from "@/components/i18n/lang-swap";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type SiteFooterProps = {
  dict: Dictionary;
};

export function SiteFooter({ dict }: SiteFooterProps) {
  return (
    <footer className="px-4 py-6 sm:px-6">
      <LangSwap name="lang-footer">
        <div className="mx-auto flex w-full max-w-[68ch] flex-col gap-2 sm:flex-row sm:items-center sm:gap-6 xl:max-w-[calc(68ch+21rem)]">
          <div className="min-h-5 shrink-0">
            <ApiVersion unavailableLabel={dict.footer.apiUnavailable} />
          </div>
          <p
            data-testid="disclaimer"
            className="text-sm leading-[1.4] text-muted-foreground sm:ms-auto sm:text-end"
          >
            {dict.footer.disclaimer}
          </p>
        </div>
      </LangSwap>
    </footer>
  );
}
