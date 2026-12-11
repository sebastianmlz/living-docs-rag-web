import { SITE_NAME } from "@/lib/i18n/locales";

export function SiteHeader() {
  return (
    <header className="px-4 py-5 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-[68ch] items-center justify-between gap-4 xl:max-w-[calc(68ch+21rem)]">
        <p className="text-base font-semibold tracking-[-0.01em] text-foreground">
          {SITE_NAME}
        </p>
      </div>
    </header>
  );
}
