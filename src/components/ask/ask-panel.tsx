"use client";

import dynamic from "next/dynamic";
import { type ReactNode, useEffect, useRef, ViewTransition } from "react";

import { isBusy } from "@/lib/ask/state";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";

import { Answer } from "./answer";
import { Composer } from "./composer";
import { ErrorCard } from "./error-card";
import { useAsk } from "./use-ask";
import { useReveal } from "./use-reveal";

// Carga diferida: evita incluir `motion` en la hidratación inicial de la portada.
const loadAskStatus = () =>
  import("./ask-status").then((mod) => mod.AskStatus);
const AskStatus = dynamic(loadAskStatus);

const ASK_BRAND_SHARE = {
  "ask-submit": "ask-morph",
  default: "none",
} as const;

const ASK_BLOCK_ENTER = {
  "ask-submit": "ask-enter",
  default: "none",
} as const;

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
  const { shown, caughtUp } = useReveal(state.text, {
    instant: state.phase === "failed",
  });

  // Precarga el chunk de estado tras hidratar para que al enviar aparezca sin demora.
  useEffect(() => {
    void loadAskStatus();
  }, []);

  // Completa la respuesta recién cuando llegó `done` y el texto revelado alcanzó al recibido.
  useEffect(() => {
    if (state.doneReceived && caughtUp && busy) {
      markRevealed();
    }
  }, [state.doneReceived, caughtUp, busy, markRevealed]);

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

  // Al enviar una pregunta, vuelve arriba respetando la preferencia de movimiento reducido.
  useEffect(() => {
    if (state.id === 0) return;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }, [state.id]);

  return (
    <div
      className={cn(
        "flex flex-1 flex-col",
        isIdle ? "pt-[clamp(3.5rem,18svh,10.5rem)]" : "pt-6",
      )}
    >
      <div className="flex flex-1 flex-col pb-8">
        <ViewTransition
          key={isIdle ? "welcome" : "compact"}
          name="ask-brand"
          share={ASK_BRAND_SHARE}
          default="none"
        >
          {isIdle ? welcome : compactHeader}
        </ViewTransition>

        {!isIdle && (
          <ViewTransition
            key={state.id}
            enter={ASK_BLOCK_ENTER}
            default="none"
          >
            <div className="mt-8 flex w-full max-w-[68ch] flex-col gap-5">
              <h2 className="whitespace-pre-wrap break-words text-[1.5625rem] font-semibold leading-[1.25] text-foreground">
                {state.question}
              </h2>
              {(state.phase === "searching" ||
                state.phase === "generating") && (
                <AskStatus
                  phase={state.phase}
                  startedAt={state.startedAt}
                  texts={texts}
                />
              )}
              <div className="flex flex-col">
                <Answer text={shown} busy={busy} texts={texts} />
                {state.phase === "failed" && (
                  <ErrorCard
                    texts={texts}
                    className={shown ? "mt-5" : undefined}
                  />
                )}
              </div>
            </div>
          </ViewTransition>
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
