"use client";

import { useEffect, useState } from "react";

function snapshot(retryAt: number | null) {
  return { retryAt, remaining: retryAt === null ? null : retryAt - Date.now() };
}

export function useCountdown(retryAt: number | null): number | null {
  const [clock, setClock] = useState(() => snapshot(retryAt));
  if (clock.retryAt !== retryAt) {
    // Bloquea la caja al recibir el límite, sin esperar al primer segundo.
    setClock(() => snapshot(retryAt));
  }

  const active = clock.remaining !== null && clock.remaining > 0;
  useEffect(() => {
    if (!active || retryAt === null) return;
    const id = window.setInterval(() => setClock(snapshot(retryAt)), 1000);
    return () => window.clearInterval(id);
  }, [active, retryAt]);

  return clock.remaining;
}
