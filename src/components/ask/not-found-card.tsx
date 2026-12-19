import { SearchX } from "lucide-react";

import { SwapText } from "@/components/i18n/swap-text";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { fill } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type NotFoundCardProps = {
  reviewed: number;
  texts: Dictionary["ask"]["notFound"];
};

export function notFoundCopy(
  reviewed: number,
  texts: Dictionary["ask"]["notFound"],
) {
  const body =
    reviewed === 0
      ? texts.body
      : reviewed === 1
        ? texts.bodyReviewedOne
        : fill(texts.bodyReviewedOther, { count: reviewed });
  return { title: texts.title, body, hint: texts.hint };
}

export function NotFoundCard({ reviewed, texts }: NotFoundCardProps) {
  const { title, body, hint } = notFoundCopy(reviewed, texts);

  return (
    // El anuncio sale por la región de estado persistente de AskPanel; se quita el role="alert" de Alert.
    <Alert variant="neutral" role={undefined} data-testid="ask-not-found">
      <SearchX aria-hidden="true" />
      <AlertTitle>
        <SwapText text={title} />
      </AlertTitle>
      <AlertDescription>
        <p>
          <SwapText text={body} />
        </p>
        <p>
          <SwapText text={hint} />
        </p>
      </AlertDescription>
    </Alert>
  );
}
