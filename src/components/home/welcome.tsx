import { FastApiLogo } from "@/components/brand/fastapi-logo";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type WelcomeProps = {
  dict: Dictionary;
};

export function Welcome({ dict }: WelcomeProps) {
  return (
    <section className="flex max-w-[68ch] flex-col items-start">
      <FastApiLogo label={dict.welcome.logoLabel} className="mb-6" />
      <h1 className="text-balance text-[clamp(2rem,5vw,3rem)] font-bold leading-[1.1] tracking-[-0.01em] text-foreground">
        {dict.welcome.title}
      </h1>
      <p className="mt-4 text-pretty text-xl font-normal leading-[1.5] text-muted-foreground">
        {dict.welcome.subtitle}
      </p>
    </section>
  );
}
