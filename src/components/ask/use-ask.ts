"use client";

import {
  addTransitionType,
  startTransition,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";

import { streamAsk } from "@/lib/ask/client";
import type { AskSource } from "@/lib/ask/events";
import { classifyFailure } from "@/lib/ask/failure";
import type { HistoryEntry } from "@/lib/ask/history";
import { saveToHistory } from "@/lib/ask/history-storage";
import { isNotFound } from "@/lib/ask/no-answer";
import { localDate } from "@/lib/ask/saved-date";
import {
  loadSavedExamples,
  type SavedAnswer,
} from "@/lib/ask/saved-examples";
import { askReducer, initialAskState } from "@/lib/ask/state";
import type { Locale } from "@/lib/i18n/locales";

type ExamplesCache = {
  lang: Locale;
  promise: Promise<ReadonlyMap<string, SavedAnswer>>;
  loaded: ReadonlyMap<string, SavedAnswer> | null;
};

function startSubmitTransition(action: () => void) {
  startTransition(() => {
    addTransitionType("ask-submit");
    action();
  });
}

export function useAsk(
  lang: Locale,
  onHistorySaved?: (entries: HistoryEntry[]) => void,
) {
  const [state, dispatch] = useReducer(askReducer, initialAskState);
  const [contentLang, setContentLang] = useState<Locale | null>(null);
  const [fromHistory, setFromHistory] = useState(false);
  const [waitingExamples, setWaitingExamples] = useState(false);
  const inFlightRef = useRef(false);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const examplesRef = useRef<ExamplesCache | null>(null);
  const onHistorySavedRef = useRef(onHistorySaved);
  useEffect(() => {
    onHistorySavedRef.current = onHistorySaved;
  }, [onHistorySaved]);

  // Precarga las respuestas guardadas del idioma después de hidratar, sin esperar al clic.
  useEffect(() => {
    const promise = loadSavedExamples(lang);
    const cache: ExamplesCache = { lang, promise, loaded: null };
    examplesRef.current = cache;
    void promise.then((loaded) => {
      cache.loaded = loaded;
    });
  }, [lang]);

  const markRevealed = useCallback(() => {
    inFlightRef.current = false;
    dispatch({ type: "revealed", now: Date.now() });
  }, []);

  const stop = useCallback((shownText: string) => {
    if (!inFlightRef.current) return;
    runIdRef.current += 1;
    inFlightRef.current = false;
    abortRef.current?.abort();
    abortRef.current = null;
    setWaitingExamples(false);
    dispatch({ type: "stop", text: shownText, now: Date.now() });
  }, []);

  const runStream = useCallback((question: string, runId: number) => {
    const controller = new AbortController();
    abortRef.current = controller;
    const isCurrent = () => runIdRef.current === runId;

    void (async () => {
      let gotDone = false;
      let sources: AskSource[] | null = null;
      let text = "";
      try {
        for await (const event of streamAsk(question, controller.signal)) {
          if (!isCurrent()) return;
          if (event.type === "sources") {
            if (sources === null) sources = event.data;
            dispatch({ type: "sources", sources: event.data });
          } else if (event.type === "delta") {
            text += event.data.text;
            dispatch({ type: "delta", text: event.data.text });
          } else if (event.type === "done") {
            gotDone = true;
            dispatch({
              type: "done",
              llmCalled: event.data.llm_called,
              retrievalMs: event.data.retrieval_ms,
            });
            if (
              text.trim() !== "" &&
              !isNotFound(event.data.llm_called, text)
            ) {
              const saved = saveToHistory({
                question,
                savedAt: localDate(new Date()),
                text,
                sources: sources ?? [],
              });
              if (saved !== null) {
                onHistorySavedRef.current?.(saved);
              }
            }
          }
        }
      } catch (err) {
        if (!isCurrent()) return;
        inFlightRef.current = false;
        const now = Date.now();
        dispatch({ type: "fail", now, error: classifyFailure(err, now) });
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        if (isCurrent() && !gotDone) {
          inFlightRef.current = false;
        }
      }
    })();
  }, []);

  const submit = useCallback(
    (question: string) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      const runId = ++runIdRef.current;

      startSubmitTransition(() => {
        setContentLang(null);
        setFromHistory(false);
        dispatch({ type: "submit", question, now: Date.now() });
      });

      runStream(question, runId);
    },
    [runStream],
  );

  const submitExample = useCallback(
    (question: string) => {
      if (inFlightRef.current) return;

      const exampleLang = lang;
      const cache = examplesRef.current;
      if (cache && cache.lang === exampleLang && cache.loaded !== null) {
        const answer = cache.loaded.get(question);
        if (!answer) {
          submit(question);
          return;
        }
        runIdRef.current += 1;
        const now = Date.now();
        startSubmitTransition(() => {
          setContentLang(exampleLang);
          setFromHistory(false);
          dispatch({ type: "submit", question, now });
          dispatch({ type: "saved", answer, now });
        });
        return;
      }

      inFlightRef.current = true;
      const runId = ++runIdRef.current;
      setWaitingExamples(true);
      const promise =
        cache && cache.lang === exampleLang
          ? cache.promise
          : loadSavedExamples(exampleLang);

      startSubmitTransition(() => {
        setContentLang(null);
        setFromHistory(false);
        dispatch({ type: "submit", question, now: Date.now() });
      });

      void promise.then((loaded) => {
        if (runIdRef.current !== runId) return;
        setWaitingExamples(false);
        const answer = loaded.get(question);
        if (answer) {
          inFlightRef.current = false;
          setContentLang(exampleLang);
          dispatch({ type: "saved", answer, now: Date.now() });
        } else {
          runStream(question, runId);
        }
      });
    },
    [lang, runStream, submit],
  );

  const openHistory = useCallback((entry: HistoryEntry) => {
    if (inFlightRef.current) return;
    runIdRef.current += 1;
    const now = Date.now();
    startSubmitTransition(() => {
      setContentLang(null);
      setFromHistory(true);
      dispatch({ type: "submit", question: entry.question, now });
      dispatch({ type: "saved", answer: entry, now });
    });
  }, []);

  return {
    state,
    contentLang,
    fromHistory,
    waitingExamples,
    submit,
    submitExample,
    openHistory,
    markRevealed,
    stop,
  };
}
