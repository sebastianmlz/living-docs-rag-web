import { FastApiLogo } from "@/components/brand/fastapi-logo";
import { LangSwap } from "@/components/i18n/lang-swap";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type WelcomeProps = {
  dict: Dictionary;
};

export function Welcome({ dict }: WelcomeProps) {
  return (
    <section className="flex max-w-[68ch] flex-col items-start">
      <FastApiLogo label={dict.welcome.logoLabel} className="mb-6" />
      <LangSwap name="lang-welcome-title">
        <h1 className="text-balance text-[clamp(2rem,5vw,3rem)] font-bold leading-[1.1] tracking-[-0.01em] text-foreground">
          {dict.welcome.title}
        </h1>
      </LangSwap>
      <LangSwap name="lang-welcome-text">
        <p className="mt-4 text-pretty text-xl font-normal leading-[1.5] text-muted-foreground">
          {dict.welcome.subtitle}
        </p>
      </LangSwap>
    </section>
  );
}
