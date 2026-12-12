"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { nextShown } from "@/lib/ask/reveal";

const REVEAL_INTERVAL_MS = 40;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

type UseRevealOptions = {
  instant?: boolean;
};

type UseRevealResult = {
  shown: string;
  caughtUp: boolean;
};

function subscribeImmediateMode(onStoreChange: () => void): () => void {
  document.addEventListener("visibilitychange", onStoreChange);
  const media =
    typeof window.matchMedia === "function"
      ? window.matchMedia(REDUCED_MOTION_QUERY)
      : null;
  media?.addEventListener("change", onStoreChange);

  return () => {
    document.removeEventListener("visibilitychange", onStoreChange);
    media?.removeEventListener("change", onStoreChange);
  };
}

function getImmediateModeSnapshot(): boolean {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    return true;
  }
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  ) {
    return true;
  }
  return false;
}

function getServerImmediateModeSnapshot(): boolean {
  return false;
}

export function useReveal(
  text: string,
  { instant = false }: UseRevealOptions = {},
): UseRevealResult {
  const immediateByEnv = useSyncExternalStore(
    subscribeImmediateMode,
    getImmediateModeSnapshot,
    getServerImmediateModeSnapshot,
  );
  const showAll = instant || immediateByEnv;

  const [shownState, setShownState] = useState("");
  const textRef = useRef(text);

  if (!text.startsWith(shownState)) {
    setShownState("");
  } else if (showAll && shownState.length < text.length) {
    setShownState(text);
  }

  useEffect(() => {
    textRef.current = text;
  }, [text]);

  const active = !showAll && shownState.length < text.length;

  useEffect(() => {
    if (!active) return;

    const id = window.setInterval(() => {
      setShownState((prev) => {
        const current = textRef.current;
        const base = current.startsWith(prev) ? prev.length : 0;
        return current.slice(0, nextShown(current, base));
      });
    }, REVEAL_INTERVAL_MS);

    return () => window.clearInterval(id);
  }, [active]);

  const validShown = text.startsWith(shownState) ? shownState : "";
  const shown = showAll ? text : validShown;
  return {
    shown,
    caughtUp: shown.length >= text.length,
  };
}
