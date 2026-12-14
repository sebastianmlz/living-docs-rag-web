"use client";

import { useEffect, useState } from "react";

type Result = {
  text: string;
  ids: number[];
  cited: ReadonlySet<number>;
};

export function useCitedIds(
  text: string,
  ids: number[],
  enabled: boolean,
): ReadonlySet<number> | null {
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    void import("@/lib/markdown/cited-ids").then(({ citedIds }) => {
      if (cancelled) return;
      setResult({ text, ids, cited: citedIds(text, new Set(ids)) });
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, text, ids]);

  // Mientras se calcula la nueva respuesta, no mostrar las citas de la anterior.
  return enabled && result?.text === text && result.ids === ids
    ? result.cited
    : null;
}
