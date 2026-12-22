"use client";

import { FastApiLogo } from "@/components/brand/fastapi-logo";
import { useLanguage } from "@/components/i18n/language-provider";
import { SwapText } from "@/components/i18n/swap-text";
import { HomeLink } from "@/components/layout/home-link";

export function CompactHeader() {
  const { dict } = useLanguage();

  return (
    <HomeLink
      name={dict.compact.title}
      data-slot="compact-header"
      className="flex min-h-9 min-w-0 items-center gap-2 xl:gap-2.5"
    >
      <FastApiLogo
        label={dict.welcome.logoLabel}
        className="size-6 shrink-0 xl:size-7"
      />
      <h1 className="text-[0.9375rem] font-semibold leading-[1.25] tracking-[-0.01em] text-foreground text-balance sm:text-base xl:text-xl">
        <SwapText text={dict.compact.title} />
      </h1>
    </HomeLink>
  );
}
