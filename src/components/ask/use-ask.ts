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
import { classifyFailure } from "@/lib/ask/failure";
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

export function useAsk(lang: Locale) {
  const [state, dispatch] = useReducer(askReducer, initialAskState);
  const [waitingExamples, setWaitingExamples] = useState(false);
  const inFlightRef = useRef(false);
  const examplesRef = useRef<ExamplesCache | null>(null);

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
      try {
        for await (const event of streamAsk(question)) {
          if (event.type === "sources") {
            dispatch({ type: "sources", sources: event.data });
          } else if (event.type === "delta") {
            dispatch({ type: "delta", text: event.data.text });
          } else if (event.type === "done") {
            gotDone = true;
            dispatch({
              type: "done",
              llmCalled: event.data.llm_called,
              retrievalMs: event.data.retrieval_ms,
            });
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
        dispatch({ type: "submit", question, now: Date.now() });
      });

      runStream(question);
    },
    [runStream],
  );

  const submitExample = useCallback(
    (question: string) => {
      if (inFlightRef.current) return;

      const cache = examplesRef.current;
      if (cache && cache.lang === lang && cache.loaded !== null) {
        const answer = cache.loaded.get(question);
        if (!answer) {
          submit(question);
          return;
        }
        const now = Date.now();
        startSubmitTransition(() => {
          dispatch({ type: "submit", question, now });
          dispatch({ type: "saved", answer, now });
        });
        return;
      }

      inFlightRef.current = true;
      setWaitingExamples(true);
      const promise =
        cache && cache.lang === lang ? cache.promise : loadSavedExamples(lang);

      startSubmitTransition(() => {
        dispatch({ type: "submit", question, now: Date.now() });
      });

      void promise.then((loaded) => {
        setWaitingExamples(false);
        const answer = loaded.get(question);
        if (answer) {
          inFlightRef.current = false;
          dispatch({ type: "saved", answer, now: Date.now() });
        } else {
          runStream(question);
        }
      });
    },
    [lang, runStream, submit],
  );

  return { state, waitingExamples, submit, submitExample, markRevealed };
}
