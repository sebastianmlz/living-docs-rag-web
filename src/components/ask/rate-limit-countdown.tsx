"use client";

import { lazy, Suspense } from "react";

import { SwapText } from "@/components/i18n/swap-text";
import {
  describeRemaining,
  formatClock,
  remainingParts,
  remainingTemplate,
  type RateLimitTexts,
} from "@/lib/ask/countdown";
import { fill } from "@/lib/i18n/format";

const AnimatedCounter = lazy(() => import("@/components/ui/animated-counter"));

type RateLimitCountdownProps = {
  retryAt: number;
  remaining: number;
  texts: RateLimitTexts;
};

export function RateLimitCountdown({
  retryAt,
  remaining,
  texts,
}: RateLimitCountdownProps) {
  const parts = remainingParts(remaining);
  const time = formatClock(new Date(retryAt));
  const text = parts.kind === "expired"
    ? texts.expired
    : fill(texts.resetsAt, { time, remaining: describeRemaining(parts, texts) });

  // Conserva los marcadores numéricos para reemplazarlos por las ruedas.
  const visible =
    parts.kind === "time" ? (
      fill(texts.resetsAt, { time, remaining: remainingTemplate(parts, texts) })
        .split(/(\{hours\}|\{minutes\})/)
        .map((part, index) => {
          if (part !== "{hours}" && part !== "{minutes}") {
            return part ? <SwapText key={`text-${index}`} text={part} /> : null;
          }
          const unit = part === "{hours}" ? "hours" : "minutes";
          const value = parts[unit];
          return (
            <span key={unit} data-testid={`rate-limit-${unit}`} data-value={value}>
              <Suspense fallback={value}>
                <AnimatedCounter value={value} separator="" duration={0.24} />
              </Suspense>
            </span>
          );
        })
    ) : (
      <SwapText text={text} />
    );

  return (
    <p>
      <span data-testid="rate-limit-countdown" className="sr-only" aria-live="off">
        {text}
      </span>
      <span role="status" className="sr-only">
        {parts.kind === "expired" ? texts.expired : null}
      </span>
      <span
        data-testid="rate-limit-visible"
        aria-hidden="true"
        className="text-base leading-[1.6] text-foreground tabular-nums"
      >
        {visible}
      </span>
    </p>
  );
}
