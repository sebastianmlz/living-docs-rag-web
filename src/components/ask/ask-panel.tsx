"use client";

import dynamic from "next/dynamic";
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
} from "react";

import { useHealth } from "@/components/health/use-health";
import { useHistory } from "@/components/history/history-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { completedSeconds, isBusy, shownSources, visibleText } from "@/lib/ask/state";
import { statusPhase } from "@/lib/ask/status";
import { fill } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/locales";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { Answer } from "./answer";
import { CitationsProvider } from "./citations-context";
import { Composer } from "./composer";
import { CopyActions } from "./copy-actions";
import { ErrorCard } from "./error-card";
import { ExampleQuestions } from "./example-questions";
import { NotFoundCard, notFoundCopy } from "./not-found-card";
import { SavedNote, savedNoteText } from "./saved-note";
import { SearchTime } from "./search-time";
import { SourceList } from "./source-list";
import { StoppedNote } from "./stopped-note";
import { useAsk } from "./use-ask";
import { useCitedIds } from "./use-cited-ids";
import { useCountdown } from "./use-countdown";
import { useReveal } from "./use-reveal";
import { useSharedQuestion } from "./use-shared-question";
import { wakeMessage, WakeNotice } from "./wake-notice";

// Carga diferida: evita incluir `motion` ni `sonner` en la hidratación inicial de la portada.
const loadAskStatus = () =>
  import("./ask-status").then((mod) => mod.AskStatus);
const AskStatus = dynamic(loadAskStatus);

const loadToast = () => import("@/components/ui/toast");
type ToastModule = Awaited<ReturnType<typeof loadToast>>;
const Toaster = dynamic(() => loadToast().then((mod) => mod.Toaster), {
  ssr: false,
});

const TOAST_GAP = 12;
const TOAST_DURATION_MS = 3000;
const INITIAL_COMPOSER_SPACE = 68;

const ASK_BRAND_SHARE = {
  "ask-submit": "ask-morph",
  default: "none",
} as const;

const ASK_BLOCK_ENTER = {
  "ask-submit": "ask-enter",
  default: "none",
} as const;

// En pantallas anchas la caja pasa del borde de la bienvenida al centro: que se deslice.
const ASK_COMPOSER_MOVE = {
  "ask-submit": "auto",
  default: "none",
} as const;

function keepFocusedVisible(
  panelEl: HTMLElement | null,
  composerEl: HTMLElement | null,
) {
  const active = document.activeElement;
  if (
    !panelEl ||
    !composerEl ||
    !(active instanceof HTMLElement) ||
    !panelEl.contains(active) ||
    composerEl.contains(active)
  ) {
    return;
  }
  // Solo hace falta bajar: los ejemplos quedan al final de la página, así que no hay forma de que
  // uno con foco quede por encima de la pantalla (no sobra página debajo para desplazarlo tan arriba).
  const { bottom } = active.getBoundingClientRect();
  const limit = composerEl.getBoundingClientRect().top;
  const clearance = 8;
  if (bottom + clearance > limit) {
    window.scrollBy({ top: bottom + clearance - limit, behavior: "auto" });
  }
}

type AskPanelProps = {
  texts: Dictionary["ask"];
  lang: Locale;
  welcome: ReactNode;
  compactHeader: ReactNode;
  switchingLanguage?: boolean;
};

export function AskPanel({
  texts,
  lang,
  welcome,
  compactHeader,
  switchingLanguage = false,
}: AskPanelProps) {
  const history = useHistory();
  const {
    state,
    contentLang,
    fromHistory,
    waitingExamples,
    submit,
    submitExample,
    openHistory,
    markRevealed,
    stop,
  } = useAsk(lang, history?.syncEntries);
  const health = useHealth();
  const setHistoryBusy = history?.setBusy;
  const registerHistoryOpen = history?.registerOpen;
  const historyOpen = history?.open ?? false;
  const toasterId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const composerWrapRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const focusedIdRef = useRef(0);
  const toastedIdRef = useRef(0);
  const lastToastIdRef = useRef<string | number | null>(null);
  const toastModuleRef = useRef<ToastModule | null>(null);
  const langRef = useRef(lang);
  const [toastModule, setToastModule] = useState<ToastModule | null>(null);
  const [composerSpace, setComposerSpace] = useState(INITIAL_COMPOSER_SPACE);
  const [markdownReady, setMarkdownReady] = useState(false);
  const toastOffset = composerSpace + TOAST_GAP;

  const isIdle = state.phase === "idle";
  const waking = health.kind === "waking";
  const showWakeNotice = isIdle && waking;
  const notFound = state.phase === "not_found";
  const stopped = state.phase === "stopped";
  const restoreQuestion = state.phase === "failed" || notFound || stopped;
  const busy = isBusy(state);
  const shared = useSharedQuestion(busy);
  const remaining = useCountdown(
    state.phase === "failed" ? state.error?.retryAt ?? null : null,
  );
  const locked = remaining !== null && remaining > 0;
  const sources = state.sources ?? [];
  const listedSources = shownSources(state);
  const ids = useMemo(
    () => state.sources?.map((source) => source.id) ?? [],
    [state.sources],
  );
  const { cited, ready: citedReady } = useCitedIds(
    state.text,
    ids,
    state.phase === "complete" && listedSources.length > 0,
  );
  const visible = visibleText(state);
  // Fuera de una respuesta en curso (incluye `stop` con `done` recibido), el texto aparece de una vez sin seguir revelándose.
  const { shown, caughtUp } = useReveal(visible, {
    instant: !busy,
  });
  const answerVisible = markdownReady || shown === "";
  const showCopyActions =
    state.phase === "complete" && answerVisible && citedReady;
  const showSources = listedSources.length > 0 && answerVisible && citedReady;
  const savedNote =
    state.savedAt !== null && state.phase === "complete" && answerVisible
      ? savedNoteText(state.savedAt, lang, texts.savedAnswer)
      : null;
  const phase = statusPhase(state, visible, waking && !waitingExamples);
  let statusAnnouncement = "";
  if (phase) {
    statusAnnouncement = texts[phase];
  } else if (showWakeNotice) {
    statusAnnouncement = wakeMessage(texts);
  } else if (notFound) {
    const { title, body, hint } = notFoundCopy(sources.length, texts.notFound);
    statusAnnouncement = `${title}. ${body} ${hint}`;
  } else if (stopped) {
    statusAnnouncement = texts.stopped;
  } else if (savedNote) {
    statusAnnouncement = fromHistory
      ? `${savedNote}: ${state.question}`
      : savedNote;
  }

  const dismissLastToast = useCallback(() => {
    const id = lastToastIdRef.current;
    if (id === null) return;
    lastToastIdRef.current = null;
    toastModuleRef.current?.toast.dismiss(id);
  }, []);

  const handleAnswerReady = useCallback(() => {
    setMarkdownReady(true);
  }, []);

  // Mueve el foco al contenedor de la caja antes de deshabilitarla o desmontar el disparador.
  const focusComposer = useCallback(() => {
    composerWrapRef.current?.focus({ preventScroll: true });
  }, []);

  const submitQuestion = useCallback(
    (question: string) => {
      focusComposer();
      submit(question);
    },
    [focusComposer, submit],
  );

  const pickExample = useCallback(
    (question: string) => {
      focusComposer();
      submitExample(question);
    },
    [focusComposer, submitExample],
  );

  const handleStop = useCallback(() => {
    stop(markdownReady ? shown : "");
  }, [stop, markdownReady, shown]);

  const handleStopRef = useRef(handleStop);
  useLayoutEffect(() => {
    handleStopRef.current = handleStop;
  }, [handleStop]);

  // Precarga el estado y los avisos tras hidratar para que aparezcan sin demora.
  useEffect(() => {
    let cancelled = false;
    void loadAskStatus();
    void loadToast().then((mod) => {
      if (cancelled) return;
      toastModuleRef.current = mod;
      setToastModule(mod);
    });
    return () => {
      cancelled = true;
      dismissLastToast();
    };
  }, [dismissLastToast]);

  // La lista de fuentes y el aviso reservan la altura de la caja y el espacio hasta el pie.
  useEffect(() => {
    const composerEl = composerWrapRef.current;
    const panelEl = panelRef.current;
    if (!composerEl) return;

    const updateOffset = () => {
      const rect = composerEl.getBoundingClientRect();
      if (rect.height === 0) return;
      const gapBelow = Math.max(0, window.innerHeight - rect.bottom);
      setComposerSpace(Math.round(rect.height + gapBelow));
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

  // Si el aviso aparece con un elemento del panel enfocado (como un ejemplo), desplaza lo justo para no taparlo.
  useLayoutEffect(() => {
    if (showWakeNotice) {
      keepFocusedVisible(panelRef.current, composerWrapRef.current);
    }
  }, [showWakeNotice]);

  // Completa la respuesta recién cuando llegó `done`, el texto revelado alcanzó al recibido y Markdown puede mostrarlo.
  useEffect(() => {
    if (state.doneReceived && caughtUp && answerVisible && busy) {
      markRevealed();
    }
  }, [state.doneReceived, caughtUp, answerVisible, busy, markRevealed]);

  // Registra cómo abrir una entrada del historial en esta conversación.
  useEffect(() => {
    if (!registerHistoryOpen) return;
    return registerHistoryOpen(openHistory);
  }, [registerHistoryOpen, openHistory]);

  // Informa al panel de historial si hay una respuesta en curso.
  useEffect(() => {
    if (!setHistoryBusy) return;
    setHistoryBusy(busy);
    return () => {
      setHistoryBusy(false);
    };
  }, [setHistoryBusy, busy]);

  // Escape detiene desde cualquier parte; con el historial abierto, Base UI cancela y corta su propagación.
  useLayoutEffect(() => {
    if (!busy) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.repeat || event.defaultPrevented) {
        return;
      }
      handleStopRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy]);

  // Devuelve el foco al terminar, fallar o detener (una vez por `id`). Antes de pintar: si no, quien llega a
  // apretar Tab apenas aparece la tarjeta de error pierde el foco cuando el efecto corre después.
  // Si la respuesta vino del historial o el panel está abierto, el foco no sale de donde está.
  useLayoutEffect(() => {
    if (
      (state.phase === "complete" || restoreQuestion) &&
      !locked &&
      !fromHistory &&
      focusedIdRef.current !== state.id
    ) {
      focusedIdRef.current = state.id;
      if (!historyOpen) {
        textareaRef.current?.focus();
        if (stopped) {
          textareaRef.current?.select();
        }
      }
    }
  }, [state.phase, state.id, restoreQuestion, stopped, locked, fromHistory, historyOpen]);

  // Si el idioma cambia con el aviso a la vista, se cierra para que no quede en el idioma anterior.
  useEffect(() => {
    if (langRef.current === lang) return;
    langRef.current = lang;
    dismissLastToast();
  }, [lang, dismissLastToast]);

  // Si se abre el historial con el aviso a la vista, se cierra para no tapar el panel.
  useEffect(() => {
    if (historyOpen) {
      dismissLastToast();
    }
  }, [historyOpen, dismissLastToast]);

  // Avisa cuando la respuesta se completa (una vez por `id`); una guardada o con el panel abierto no muestra aviso.
  // Espera a que cargue el módulo del aviso y a que termine cualquier borrado de idioma.
  useEffect(() => {
    if (
      state.phase === "complete" &&
      state.savedAt === null &&
      !switchingLanguage &&
      toastedIdRef.current !== state.id
    ) {
      if (historyOpen) {
        toastedIdRef.current = state.id;
        return;
      }
      if (!toastModule) return;
      toastedIdRef.current = state.id;
      const message = fill(texts.complete, {
        seconds: completedSeconds(state),
      });
      lastToastIdRef.current =
        toastModule.toast.success(message, {
          duration: TOAST_DURATION_MS,
          toasterId,
          dismissLabel: texts.dismiss,
        }) ?? null;
    }
  }, [
    toastModule,
    state,
    switchingLanguage,
    historyOpen,
    texts.complete,
    texts.dismiss,
    toasterId,
  ]);

  // Marca <html> mientras hay una pregunta en pantalla: debajo de 1280px, el encabezado del sitio
  // oculta su nombre para dejarle lugar al compacto. Si la página queda oculta (Cache Components),
  // la limpieza quita la marca.
  useEffect(() => {
    if (isIdle) return;
    const root = document.documentElement;
    root.dataset.askActive = "";
    return () => {
      delete root.dataset.askActive;
    };
  }, [isIdle]);

  // Al enviar una pregunta, cierra avisos previos y vuelve arriba respetando movimiento reducido.
  useEffect(() => {
    if (state.id === 0) return;
    dismissLastToast();
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [state.id, dismissLastToast]);

  return (
    // En la portada, `4.75rem` es el alto del encabezado (`h-19`): si cambia, hay que ajustarlo, o la
    // caja vuelve a saltar con el aviso en pantallas chicas.
    <div
      ref={panelRef}
      style={{ "--composer-space": `${composerSpace}px` } as CSSProperties}
      className={cn(
        "flex flex-1 flex-col",
        isIdle
          ? "max-sm:min-h-[calc(100svh-4.75rem)] pt-[clamp(0rem,calc(35svh-14rem),8rem)]"
          : "pt-4 sm:pt-6",
      )}
    >
      {/* Región persistente: los lectores de pantalla anuncian la carga, cambios de fase y "no encontrado" sin desmontarla. */}
      <span role="status" className="sr-only">
        {statusAnnouncement}
      </span>
      <div className={cn("flex flex-1 flex-col", isIdle ? "pb-3" : "pb-8")}>
        {isIdle ? (
          <>
            <ViewTransition
              key="welcome"
              name="ask-brand"
              share={ASK_BRAND_SHARE}
              default="none"
            >
              {welcome}
            </ViewTransition>
            <ExampleQuestions
              texts={texts.examples}
              onPick={pickExample}
            />
          </>
        ) : (
          // El compacto sube a la fila del encabezado del sitio (mismo alto y mismo contenedor):
          // en el lugar del nombre debajo de 1280px, y centrado desde ahí.
          <div className="pointer-events-none absolute inset-x-0 top-0 flex h-19 items-center px-4 sm:h-21 sm:px-6">
            <div className="mx-auto flex w-full max-w-[68ch] items-center xl:max-w-[calc(68ch+21rem)] xl:justify-center">
              <div className="pointer-events-auto max-w-[calc(100%-10.25rem)] sm:max-w-[calc(100%-11.5rem)] xl:max-w-none">
                <ViewTransition
                  key="compact"
                  name="ask-brand"
                  share={ASK_BRAND_SHARE}
                  default="none"
                >
                  {compactHeader}
                </ViewTransition>
              </div>
            </div>
          </div>
        )}

        {!isIdle && (
          <ViewTransition
            key={state.id}
            enter={ASK_BLOCK_ENTER}
            default="none"
          >
            <TooltipProvider delay={300}>
              <CitationsProvider
                sources={sources}
                active={showSources}
                lang={lang}
                texts={texts}
                onJump={dismissLastToast}
              >
                <div className="mx-auto flex w-full max-w-[68ch] flex-col gap-5">
                  <h2
                    lang={contentLang ?? undefined}
                    className="whitespace-pre-wrap break-words text-[1.5625rem] font-semibold leading-[1.25] text-foreground"
                  >
                    {state.question}
                  </h2>
                  {phase && (
                    <AskStatus
                      phase={phase}
                      startedAt={state.startedAt}
                      texts={texts}
                    />
                  )}
                  <div className="flex flex-col xl:grid xl:grid-cols-[minmax(0,1fr)_0px]">
                    <div className="flex min-w-0 flex-col">
                      <Answer
                        text={shown}
                        busy={busy}
                        texts={texts}
                        uiLang={lang}
                        contentLang={contentLang ?? undefined}
                        sources={sources}
                        onReady={handleAnswerReady}
                      />
                      {notFound && (
                        <NotFoundCard reviewed={sources.length} texts={texts.notFound} />
                      )}
                      {state.phase === "failed" && (
                        <ErrorCard
                          error={state.error}
                          remaining={remaining}
                          texts={texts}
                          onRetry={() => submitQuestion(state.question)}
                          className={shown ? "mt-5" : undefined}
                        />
                      )}
                      {state.retrievalMs !== null &&
                        (notFound ||
                          (state.phase === "complete" && answerVisible)) && (
                          <SearchTime
                            ms={state.retrievalMs}
                            lang={lang}
                            template={texts.searchTime}
                          />
                        )}
                      {savedNote && <SavedNote text={savedNote} />}
                      {showCopyActions && (
                        <CopyActions
                          question={state.question}
                          text={state.text}
                          sources={listedSources}
                          cited={cited}
                          texts={texts}
                        />
                      )}
                      {stopped && (
                        <StoppedNote
                          text={texts.stopped}
                          className={shown ? "mt-4" : undefined}
                        />
                      )}
                    </div>
                    {showSources && (
                      <SourceList
                        title={texts.sourcesTitle}
                        sources={listedSources}
                        texts={texts}
                        cited={cited}
                      />
                    )}
                  </div>
                </div>
              </CitationsProvider>
            </TooltipProvider>
          </ViewTransition>
        )}
      </div>

      <div
        ref={composerWrapRef}
        tabIndex={-1}
        className={cn(
          "sticky bottom-0 mt-auto w-full max-w-[68ch] bg-background pt-2 pb-2 sm:pt-4",
          !isIdle && "mx-auto",
        )}
      >
        {/* `10.5rem` es la mitad de la columna de fuentes (`21rem` en `page.tsx`): compensa que la caja
            se centre al enviar. Si cambia ese ancho, cambia también acá. */}
        <WakeNotice
          open={showWakeNotice}
          texts={texts}
          className={!isIdle ? "xl:-translate-x-[10.5rem]" : undefined}
        />
        <ViewTransition update={ASK_COMPOSER_MOVE} default="none">
          <div>
            <Composer
              texts={texts}
              busy={busy || locked}
              onSubmit={submitQuestion}
              onStop={busy ? handleStop : undefined}
              textareaRef={textareaRef}
              clearId={fromHistory ? undefined : state.id}
              restore={
                restoreQuestion
                  ? { id: state.id, text: state.question }
                  : null
              }
              shared={shared}
              focusShared={!historyOpen && !locked}
            />
          </div>
        </ViewTransition>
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
