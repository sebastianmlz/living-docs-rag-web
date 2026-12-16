"use client";

import { useEffect, useLayoutEffect, useState } from "react";

import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";

const EXIT_FALLBACK_MS = 200;

export type WakeNoticeTexts = Pick<Dictionary["ask"], "waking" | "wakingHint">;

export function wakeMessage(texts: WakeNoticeTexts): string {
  return `${texts.waking} ${texts.wakingHint}`;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type WakeNoticeProps = {
  open: boolean;
  texts: WakeNoticeTexts;
  className?: string;
};

// Aviso discreto sobre la caja mientras /health tarda más de 2 s; el anuncio sale de la región role="status" del panel.
export function WakeNotice({ open, texts, className }: WakeNoticeProps) {
  const [prevOpen, setPrevOpen] = useState(open);
  const [exiting, setExiting] = useState(false);
  const [onScreen, setOnScreen] = useState(false);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setExiting(false);
    } else if (onScreen && !prefersReducedMotion()) {
      setExiting(true);
    }
  }

  // Solo se desvanece si la página estuvo pintada en pantalla; al ocultarse en Cache Components se resetea y se quita directo.
  useLayoutEffect(() => {
    const frame = window.requestAnimationFrame(() => setOnScreen(true));
    return () => {
      window.cancelAnimationFrame(frame);
      setOnScreen(false);
      setExiting(false);
    };
  }, []);

  // Respaldo por si la transición de salida no dispara transitionend (por ejemplo, pestaña en segundo plano o entorno sin transiciones CSS).
  useEffect(() => {
    if (!exiting) return;
    const timer = window.setTimeout(() => setExiting(false), EXIT_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [exiting]);

  if (!open && !exiting) return null;

  return (
    <div
      data-testid="wake-notice"
      data-exiting={exiting ? "" : undefined}
      aria-hidden={exiting || undefined}
      className={cn("wake-notice mb-3 flex flex-col gap-2", className)}
      onTransitionEnd={(event) => {
        if (
          exiting &&
          event.target === event.currentTarget &&
          event.propertyName === "opacity"
        ) {
          setExiting(false);
        }
      }}
    >
      <p className="text-sm leading-[1.4] text-muted-foreground">
        {wakeMessage(texts)}
      </p>
      <div
        data-testid="wake-bar"
        aria-hidden="true"
        className="wake-bar h-0.5 w-full overflow-hidden bg-border"
      />
    </div>
  );
}
