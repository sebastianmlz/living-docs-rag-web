"use client";

import { FastApiLogo } from "@/components/brand/fastapi-logo";
import { useLanguage } from "@/components/i18n/language-provider";
import { SwapText } from "@/components/i18n/swap-text";

export function Welcome() {
  const { dict } = useLanguage();

  return (
    <section className="flex max-w-[68ch] flex-col items-start">
      <FastApiLogo label={dict.welcome.logoLabel} className="mb-6" />
      <h1 className="text-balance text-[clamp(2rem,5vw,3rem)] font-bold leading-[1.1] tracking-[-0.01em] text-foreground">
        <SwapText text={dict.welcome.title} />
      </h1>
      <p className="mt-4 text-pretty text-xl font-normal leading-[1.5] text-muted-foreground">
        <SwapText text={dict.welcome.subtitle} />
      </p>
    </section>
  );
}
