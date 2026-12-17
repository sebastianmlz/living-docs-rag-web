"use client";

import { useEffect, useState } from "react";

type Result = {
  text: string;
  ids: number[];
  cited: ReadonlySet<number> | null;
};

type UseCitedIdsResult = {
  cited: ReadonlySet<number> | null;
  ready: boolean;
};

export function useCitedIds(
  text: string,
  ids: number[],
  enabled: boolean,
): UseCitedIdsResult {
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    void import("@/lib/markdown/cited-ids")
      .then(({ citedIds }) => citedIds(text, new Set(ids)))
      .catch(() => null)
      .then((cited) => {
        if (cancelled) return;
        setResult({ text, ids, cited });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, text, ids]);

  if (!enabled) {
    return { cited: null, ready: true };
  }

  // Mientras se calcula la nueva respuesta, no mostrar las citas de la anterior.
  const ready = result?.text === text && result.ids === ids;
  return { cited: ready ? result.cited : null, ready };
}
