"use client";

import {
  addTransitionType,
  startTransition,
  useCallback,
  useReducer,
  useRef,
} from "react";

import { streamAsk } from "@/lib/ask/client";
import { classifyFailure } from "@/lib/ask/failure";
import { askReducer, initialAskState } from "@/lib/ask/state";

export function useAsk() {
  const [state, dispatch] = useReducer(askReducer, initialAskState);
  const inFlightRef = useRef(false);

  const markRevealed = useCallback(() => {
    inFlightRef.current = false;
    dispatch({ type: "revealed", now: Date.now() });
  }, []);

  const submit = useCallback((question: string) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    startTransition(() => {
      addTransitionType("ask-submit");
      dispatch({ type: "submit", question, now: Date.now() });
    });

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

  return { state, submit, markRevealed };
}
