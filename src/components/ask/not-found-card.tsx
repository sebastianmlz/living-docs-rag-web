import { SearchX } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { fill } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type NotFoundCardProps = {
  reviewed: number;
  texts: Dictionary["ask"]["notFound"];
};

export function NotFoundCard({ reviewed, texts }: NotFoundCardProps) {
  const body =
    reviewed === 0
      ? texts.body
      : reviewed === 1
        ? texts.bodyReviewedOne
        : fill(texts.bodyReviewedOther, { count: reviewed });
  const hint = reviewed === 0 ? texts.hint : texts.hintReviewed;

  return (
    <Alert variant="neutral" role="status" data-testid="ask-not-found">
      <SearchX aria-hidden="true" />
      <AlertTitle>{texts.title}</AlertTitle>
      <AlertDescription>
        <p>{body}</p>
        <p>{hint}</p>
      </AlertDescription>
    </Alert>
  );
}
