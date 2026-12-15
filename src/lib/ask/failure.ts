import { AskFailure } from "./client";

export type AskErrorKind =
  | "rate_limited"
  | "quota_exhausted"
  | "unavailable"
  | "network"
  | "generic";

export type AskError = {
  kind: AskErrorKind;
  retryAt: number | null;
};

// Clasifica cualquier error capturado al llamar a /ask en uno de los 5 tipos
// de tarjeta. Para `rate_limited`, convierte `retryAfter` a timestamp absoluto.
export function classifyFailure(error: unknown, now: number): AskError {
  if (!(error instanceof AskFailure)) {
    return { kind: "generic", retryAt: null };
  }
  if (error.kind === "network") {
    return { kind: "network", retryAt: null };
  }
  if (error.code === "rate_limited" || error.status === 429) {
    if (error.retryAfter === undefined) {
      return { kind: "rate_limited", retryAt: null };
    }
    const retryAt = new Date(now + error.retryAfter * 1000).getTime();
    return {
      kind: "rate_limited",
      retryAt: Number.isNaN(retryAt) ? null : retryAt,
    };
  }
  if (error.code === "quota_exhausted") {
    return { kind: "quota_exhausted", retryAt: null };
  }
  if (error.code === "unavailable" || error.code === "not_configured") {
    return { kind: "unavailable", retryAt: null };
  }
  return { kind: "generic", retryAt: null };
}
