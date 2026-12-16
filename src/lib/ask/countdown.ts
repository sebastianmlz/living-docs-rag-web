import { fill } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

export type RateLimitTexts = Dictionary["ask"]["rateLimit"];

export type Remaining =
  | { kind: "expired" }
  | { kind: "lessThanMinute" }
  | { kind: "time"; hours: number; minutes: number };

const MINUTE_MS = 60_000;

export function remainingParts(ms: number): Remaining {
  if (ms <= 0) return { kind: "expired" };
  if (ms < MINUTE_MS) return { kind: "lessThanMinute" };
  const total = Math.floor(ms / MINUTE_MS);
  return {
    kind: "time",
    hours: Math.floor(total / 60),
    minutes: total % 60,
  };
}

export function formatClock(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function remainingTemplate(r: Remaining, texts: RateLimitTexts): string {
  if (r.kind === "expired") return texts.expired;
  if (r.kind === "lessThanMinute") return texts.lessThanMinute;
  if (r.hours === 0) return texts.minutes;
  if (r.minutes === 0) return texts.hours;
  return texts.hoursMinutes;
}

export function describeRemaining(r: Remaining, texts: RateLimitTexts): string {
  const template = remainingTemplate(r, texts);
  return r.kind === "time"
    ? fill(template, { hours: r.hours, minutes: r.minutes })
    : template;
}
