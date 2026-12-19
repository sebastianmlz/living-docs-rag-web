import { SwapText } from "@/components/i18n/swap-text";
import { formatSearchSeconds } from "@/lib/ask/search-time";
import { fill } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

type SearchTimeProps = {
  ms: number;
  lang: Locale;
  template: string;
};

export function SearchTime({ ms, lang, template }: SearchTimeProps) {
  return (
    <p
      data-testid="search-time"
      className="mt-4 text-sm leading-[1.4] text-muted-foreground tabular-nums"
    >
      <SwapText text={fill(template, { seconds: formatSearchSeconds(ms, lang) })} />
    </p>
  );
}
