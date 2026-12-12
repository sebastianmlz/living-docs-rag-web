"use client";

import dynamic from "next/dynamic";
import {
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
  ViewTransition,
} from "react";

import { completedSeconds, isBusy } from "@/lib/ask/state";
import { fill } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";

import { Answer } from "./answer";
import { Composer } from "./composer";
import { ErrorCard } from "./error-card";
import { useAsk } from "./use-ask";
import { useReveal } from "./use-reveal";

// Carga diferida: evita incluir `motion` ni `sonner` en la hidratación inicial de la portada.
const loadAskStatus = () =>
  import("./ask-status").then((mod) => mod.AskStatus);
const AskStatus = dynamic(loadAskStatus);

const loadToast = () => import("@/components/ui/toast");
const Toaster = dynamic(() => loadToast().then((mod) => mod.Toaster), {
  ssr: false,
});

const TOAST_GAP = 12;
const TOAST_DURATION_MS = 3000;
const INITIAL_TOAST_OFFSET = 80;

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
  const toasterId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const composerWrapRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const currentIdRef = useRef(0);
  const focusedIdRef = useRef(0);
  const toastedIdRef = useRef(0);
  const lastToastIdRef = useRef<string | number | null>(null);
  const [toastOffset, setToastOffset] = useState(INITIAL_TOAST_OFFSET);

  const isIdle = state.phase === "idle";
  const busy = isBusy(state);
  const { shown, caughtUp } = useReveal(state.text, {
    instant: state.phase === "failed",
  });

  // Precarga el estado y los avisos tras hidratar para que aparezcan sin demora.
  useEffect(() => {
    void loadAskStatus();
    void loadToast();
    return () => {
      if (lastToastIdRef.current !== null) {
        const prevId = lastToastIdRef.current;
        lastToastIdRef.current = null;
        void loadToast().then(({ toast }) => toast.dismiss(prevId));
      }
    };
  }, []);

  // Mantiene el aviso 12px por encima de la caja cuando crece o cambia el espacio al pie.
  useEffect(() => {
    const composerEl = composerWrapRef.current;
    const panelEl = panelRef.current;
    if (!composerEl) return;

    const updateOffset = () => {
      const rect = composerEl.getBoundingClientRect();
      if (rect.height === 0) return;
      const gapBelow = Math.max(0, window.innerHeight - rect.bottom);
      const next = Math.round(rect.height + gapBelow) + TOAST_GAP;
      setToastOffset((prev) => (prev === next ? prev : next));
    };

    updateOffset();
    const observer = new ResizeObserver(updateOffset);
    observer.observe(composerEl);
    if (panelEl) observer.observe(panelEl);
    window.addEventListener("resize", updateOffset, { passive: true });
    window.addEventListener("scroll", updateOffset, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateOffset);
      window.removeEventListener("scroll", updateOffset);
    };
  }, []);

  // Completa la respuesta recién cuando llegó `done` y el texto revelado alcanzó al recibido.
  useEffect(() => {
    if (state.doneReceived && caughtUp && busy) {
      markRevealed();
    }
  }, [state.doneReceived, caughtUp, busy, markRevealed]);

  // Devuelve el foco al terminar o fallar y avisa cuando la respuesta se completa (una vez por `id`).
  useEffect(() => {
    if (
      (state.phase === "complete" || state.phase === "failed") &&
      focusedIdRef.current !== state.id
    ) {
      focusedIdRef.current = state.id;
      textareaRef.current?.focus();
    }
    if (state.phase === "complete" && toastedIdRef.current !== state.id) {
      toastedIdRef.current = state.id;
      const id = state.id;
      const message = fill(texts.complete, {
        seconds: completedSeconds(state),
      });
      void loadToast().then(({ toast }) => {
        if (currentIdRef.current !== id) return;
        lastToastIdRef.current = toast.success(message, {
          duration: TOAST_DURATION_MS,
          toasterId,
          dismissLabel: texts.dismiss,
        });
      });
    }
  }, [state, texts.complete, texts.dismiss, toasterId]);

  // Al enviar una pregunta, cierra avisos previos y vuelve arriba respetando movimiento reducido.
  useEffect(() => {
    currentIdRef.current = state.id;
    if (state.id === 0) return;
    if (lastToastIdRef.current !== null) {
      const prevId = lastToastIdRef.current;
      lastToastIdRef.current = null;
      void loadToast().then(({ toast }) => toast.dismiss(prevId));
    }
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }, [state.id]);

  return (
    <div
      ref={panelRef}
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

      <div
        ref={composerWrapRef}
        className="sticky bottom-0 mt-auto w-full max-w-[68ch] bg-background pt-4 pb-2"
      >
        <Composer
          texts={texts}
          busy={busy}
          onSubmit={submit}
          textareaRef={textareaRef}
        />
      </div>

      <Toaster
        id={toasterId}
        position="bottom-center"
        containerAriaLabel={texts.notifications}
        offset={{ bottom: toastOffset }}
        mobileOffset={{ bottom: toastOffset }}
      />
    </div>
  );
}
