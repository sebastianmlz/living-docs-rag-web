import { SearchX } from "lucide-react";

import { SwapText } from "@/components/i18n/swap-text";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type NotFoundCardProps = {
  texts: Dictionary["ask"]["notFound"];
};

export function NotFoundCard({ texts }: NotFoundCardProps) {
  return (
    // El anuncio sale por la región de estado persistente de AskPanel; se quita el role="alert" de Alert.
    <Alert variant="neutral" role={undefined} data-testid="ask-not-found">
      <SearchX aria-hidden="true" />
      <AlertTitle>
        <SwapText text={texts.title} />
      </AlertTitle>
      <AlertDescription>
        <p>
          <SwapText text={texts.body} />
        </p>
        <p>
          <SwapText text={texts.hint} />
        </p>
      </AlertDescription>
    </Alert>
  );
}
