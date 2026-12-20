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

  const runStream = useCallback((question: string) => {
    void (async () => {
      let gotDone = false;
      let sources: AskSource[] | null = null;
      let text = "";
      try {
        for await (const event of streamAsk(question)) {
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
        inFlightRef.current = false;
        const now = Date.now();
        dispatch({ type: "fail", now, error: classifyFailure(err, now) });
      } finally {
        if (!gotDone) {
          inFlightRef.current = false;
        }
      }
    })();
  }, []);

  const submit = useCallback(
    (question: string) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;

      startSubmitTransition(() => {
        setContentLang(null);
        setFromHistory(false);
        dispatch({ type: "submit", question, now: Date.now() });
      });

      runStream(question);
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
        setWaitingExamples(false);
        const answer = loaded.get(question);
        if (answer) {
          inFlightRef.current = false;
          setContentLang(exampleLang);
          dispatch({ type: "saved", answer, now: Date.now() });
        } else {
          runStream(question);
        }
      });
    },
    [lang, runStream, submit],
  );

  const openHistory = useCallback((entry: HistoryEntry) => {
    if (inFlightRef.current) return;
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
  };
}
