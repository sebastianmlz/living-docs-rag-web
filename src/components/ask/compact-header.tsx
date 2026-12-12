import { FastApiLogo } from "@/components/brand/fastapi-logo";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type CompactHeaderProps = {
  dict: Dictionary;
};

export function CompactHeader({ dict }: CompactHeaderProps) {
  return (
    <div
      data-slot="compact-header"
      className="flex min-w-0 items-center gap-2 xl:gap-2.5"
    >
      <FastApiLogo
        label={dict.welcome.logoLabel}
        className="size-6 shrink-0 xl:size-7"
      />
      <h1 className="text-[0.9375rem] font-semibold leading-[1.25] tracking-[-0.01em] text-foreground text-balance sm:text-base xl:text-xl">
        {dict.compact.title}
      </h1>
    </div>
  );
}
