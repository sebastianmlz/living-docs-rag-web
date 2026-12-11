import { ApiVersion } from "@/components/api-version";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type SiteFooterProps = {
  dict: Dictionary;
};

export function SiteFooter({ dict }: SiteFooterProps) {
  return (
    <footer className="flex min-h-12 items-center border-t px-6 py-3">
      <ApiVersion unavailableLabel={dict.footer.apiUnavailable} />
    </footer>
  );
}
