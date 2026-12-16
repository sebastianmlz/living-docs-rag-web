import { SearchX } from "lucide-react";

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
  const hint = reviewed === 0 ? texts.hint : texts.hintReviewed;
  return { title: texts.title, body, hint };
}

export function NotFoundCard({ reviewed, texts }: NotFoundCardProps) {
  const { title, body, hint } = notFoundCopy(reviewed, texts);

  return (
    // El anuncio sale por la región de estado persistente de AskPanel; se quita el role="alert" de Alert.
    <Alert variant="neutral" role={undefined} data-testid="ask-not-found">
      <SearchX aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{body}</p>
        <p>{hint}</p>
      </AlertDescription>
    </Alert>
  );
}
