import { CircleAlert } from "lucide-react";

import { SwapText } from "@/components/i18n/swap-text";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AskError } from "@/lib/ask/failure";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

import { RateLimitCountdown } from "./rate-limit-countdown";

type ErrorCardProps = {
  error: AskError | null;
  remaining: number | null;
  texts: Pick<Dictionary["ask"], "failures" | "retry" | "rateLimit">;
  onRetry: () => void;
  className?: string;
};

export function ErrorCard({
  error,
  remaining,
  texts,
  onRetry,
  className,
}: ErrorCardProps) {
  const kind = error?.kind ?? "generic";
  const { title, body, hint } = texts.failures[kind];
  const retryable =
    kind === "unavailable" || kind === "network" || kind === "generic";

  return (
    <Alert
      variant="destructive"
      data-testid="ask-error"
      data-kind={kind}
      className={className}
    >
      <CircleAlert aria-hidden="true" />
      <AlertTitle>
        <SwapText text={title} />
      </AlertTitle>
      <AlertDescription>
        <p>
          <SwapText text={body} />
        </p>
        {error?.kind === "rate_limited" && error.retryAt !== null && remaining !== null ? (
          <RateLimitCountdown
            retryAt={error.retryAt}
            remaining={remaining}
            texts={texts.rateLimit}
          />
        ) : (
          <p>
            <SwapText text={hint} />
          </p>
        )}
      </AlertDescription>
      {retryable && (
        <Button variant="outline" size="lg" onClick={onRetry}>
          <SwapText text={texts.retry} />
        </Button>
      )}
    </Alert>
  );
}
