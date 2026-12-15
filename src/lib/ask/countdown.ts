import { fill } from "@/lib/i18n/format";

// Tipo local hasta que T5 agregue `ask.rateLimit` a los diccionarios.
export type RateLimitTexts = {
  resetsAt: string;
  hoursMinutes: string;
  hours: string;
  minutes: string;
  lessThanMinute: string;
  expired: string;
};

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

export function describeRemaining(r: Remaining, texts: RateLimitTexts): string {
  if (r.kind === "expired") return texts.expired;
  if (r.kind === "lessThanMinute") return texts.lessThanMinute;
  if (r.hours === 0) return fill(texts.minutes, { minutes: r.minutes });
  if (r.minutes === 0) return fill(texts.hours, { hours: r.hours });
  return fill(texts.hoursMinutes, { hours: r.hours, minutes: r.minutes });
}
