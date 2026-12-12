"use client";

import { useEffect, useState } from "react";

type ElapsedSnapshot = {
  startedAt: number;
  seconds: number;
};

function computeSeconds(startedAt: number, now: number): number {
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

export function useElapsed(startedAt: number, active: boolean): number {
  const [snapshot, setSnapshot] = useState<ElapsedSnapshot>({
    startedAt,
    seconds: 0,
  });

  useEffect(() => {
    if (!active) return;

    const id = window.setInterval(() => {
      setSnapshot({
        startedAt,
        seconds: computeSeconds(startedAt, Date.now()),
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [startedAt, active]);

  return snapshot.startedAt === startedAt ? snapshot.seconds : 0;
}
