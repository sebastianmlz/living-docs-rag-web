import { FastApiLogo } from "@/components/brand/fastapi-logo";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type CompactHeaderProps = {
  dict: Dictionary;
};

export function CompactHeader({ dict }: CompactHeaderProps) {
  return (
    <div className="flex w-full max-w-[68ch] items-center justify-center gap-2.5 text-center">
      <FastApiLogo
        label={dict.welcome.logoLabel}
        className="size-7 shrink-0"
      />
      <h1 className="text-xl font-semibold leading-[1.25] tracking-[-0.01em] text-foreground">
        {dict.compact.title}
      </h1>
    </div>
  );
}
