import { CircleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AskError } from "@/lib/ask/failure";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type ErrorCardProps = {
  error: AskError | null;
  texts: Pick<Dictionary["ask"], "failures" | "retry">;
  onRetry: () => void;
  className?: string;
};

export function ErrorCard({ error, texts, onRetry, className }: ErrorCardProps) {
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
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{body}</p>
        <p>{hint}</p>
      </AlertDescription>
      {retryable && (
        <Button variant="outline" size="lg" onClick={onRetry}>
          {texts.retry}
        </Button>
      )}
    </Alert>
  );
}
