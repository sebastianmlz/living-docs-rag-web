"use client";

import { useId } from "react";

import { SwapText } from "@/components/i18n/swap-text";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type ExampleQuestionsProps = {
  texts: Dictionary["ask"]["examples"];
  onPick: (question: string) => void;
};

export function ExampleQuestions({ texts, onPick }: ExampleQuestionsProps) {
  const labelId = useId();

  return (
    <div
      data-testid="examples"
      className="mt-8 flex w-full max-w-[68ch] flex-col items-start"
    >
      <p id={labelId} className="text-sm leading-[1.4] text-muted-foreground">
        <SwapText text={texts.label} />
      </p>
      <ul
        role="list"
        aria-labelledby={labelId}
        className="mt-1 flex w-full flex-col items-start sm:mt-1.5 sm:gap-0.5"
      >
        {texts.questions.map((question, index) => (
          <li key={index} className="max-w-full">
            <Button
              type="button"
              variant="link"
              onClick={() => onPick(question)}
              className="h-auto min-h-9 max-w-full scroll-mb-[calc(var(--composer-space,8rem)+1rem)] justify-start px-0 py-1 text-left text-base font-normal leading-[1.35] whitespace-normal break-words sm:py-1.5 sm:leading-[1.5]"
            >
              <SwapText text={question} />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
