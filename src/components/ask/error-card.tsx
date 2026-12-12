import { CircleAlert } from "lucide-react";

import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";

type ErrorCardTexts = Pick<
  Dictionary["ask"],
  "errorTitle" | "errorBody" | "errorHint"
>;

type ErrorCardProps = {
  texts: ErrorCardTexts;
  className?: string;
};

export function ErrorCard({ texts, className }: ErrorCardProps) {
  return (
    <div
      data-testid="ask-error"
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-lg border-l-[3px] border-l-destructive bg-muted px-4 py-3.5 text-foreground",
        className,
      )}
    >
      <CircleAlert
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-destructive"
      />
      <div className="min-w-0 space-y-1">
        <h3 className="text-base font-semibold leading-[1.4] text-foreground">
          {texts.errorTitle}
        </h3>
        <p className="text-base leading-[1.6] text-foreground">
          {texts.errorBody}
        </p>
        <p className="pt-0.5 text-sm leading-[1.4] text-muted-foreground">
          {texts.errorHint}
        </p>
      </div>
    </div>
  );
}
