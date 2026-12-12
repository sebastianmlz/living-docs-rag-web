"use client";

import { type ReactNode, useEffect, useRef } from "react";

import { isBusy } from "@/lib/ask/state";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";

import { Answer } from "./answer";
import { Composer } from "./composer";
import { ErrorCard } from "./error-card";
import { useAsk } from "./use-ask";

type AskPanelProps = {
  texts: Dictionary["ask"];
  welcome: ReactNode;
  compactHeader: ReactNode;
};

export function AskPanel({ texts, welcome, compactHeader }: AskPanelProps) {
  const { state, submit, markRevealed } = useAsk();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const focusedIdRef = useRef(0);

  const isIdle = state.phase === "idle";
  const busy = isBusy(state);

  // En T2 se completa apenas llega `done`; T7 lo reemplaza por el ritmo de escritura.
  useEffect(() => {
    if (state.doneReceived && busy) {
      markRevealed();
    }
  }, [state.doneReceived, busy, markRevealed]);

  // Devuelve el foco a la caja al completarse o fallar cada respuesta (una vez por `id`).
  useEffect(() => {
    if (
      (state.phase === "complete" || state.phase === "failed") &&
      focusedIdRef.current !== state.id
    ) {
      focusedIdRef.current = state.id;
      textareaRef.current?.focus();
    }
  }, [state.phase, state.id]);

  return (
    <div
      className={cn(
        "flex flex-1 flex-col",
        isIdle ? "pt-[clamp(3.5rem,18svh,10.5rem)]" : "pt-6",
      )}
    >
      <div className="flex flex-1 flex-col pb-8">
        {isIdle ? welcome : compactHeader}

        {!isIdle && (
          <div
            key={state.id}
            className="mt-8 flex w-full max-w-[68ch] flex-col gap-5"
          >
            <h2 className="whitespace-pre-wrap break-words text-[1.5625rem] font-semibold leading-[1.25] text-foreground">
              {state.question}
            </h2>
            <div className="flex flex-col">
              <Answer text={state.text} busy={busy} />
              {state.phase === "failed" && (
                <ErrorCard
                  texts={texts}
                  className={state.text ? "mt-5" : undefined}
                />
              )}
            </div>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 mt-auto w-full max-w-[68ch] bg-background pt-4 pb-2">
        <Composer
          texts={texts}
          busy={busy}
          onSubmit={submit}
          textareaRef={textareaRef}
        />
      </div>
    </div>
  );
}
