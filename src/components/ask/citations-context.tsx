"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { AskSource } from "@/lib/ask/events";
import { type MarkTarget, sameTarget } from "@/lib/ask/marking";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

const FLASH_DURATION_MS = 2000;

type CitationsValue = {
  sourceById: ReadonlyMap<number, AskSource>;
  citationLabel: string;
  target: MarkTarget | null;
  flashed: number | null;
  point(target: MarkTarget): void;
  unpoint(target: MarkTarget): void;
  focus(target: MarkTarget): void;
  blur(target: MarkTarget): void;
  jumpTo(id: number): void;
  registerSource(id: number, el: HTMLElement | null): void;
};

const CitationsContext = createContext<CitationsValue | null>(null);

type CitationsProviderProps = {
  sources: AskSource[];
  texts: Pick<Dictionary["ask"], "citationLabel">;
  onJump(): void;
  onFlashChange?: (active: boolean) => void;
  children: ReactNode;
};

export function CitationsProvider({
  sources,
  texts,
  onJump,
  onFlashChange,
  children,
}: CitationsProviderProps) {
  const [pointed, setPointed] = useState<MarkTarget | null>(null);
  const [focused, setFocused] = useState<MarkTarget | null>(null);
  const [flashed, setFlashed] = useState<number | null>(null);
  const sourceElements = useRef(new Map<number, HTMLElement>());
  const flashTimer = useRef<number | undefined>(undefined);
  const target = pointed ?? focused;
  const sourceById = useMemo(
    () => new Map(sources.map((source) => [source.id, source])),
    [sources],
  );

  // Cache Components puede ocultar la página y conservar su estado al cambiar de idioma.
  useLayoutEffect(() => {
    return () => {
      window.clearTimeout(flashTimer.current);
      onFlashChange?.(false);
      setFlashed(null);
      setPointed(null);
      setFocused(null);
    };
  }, [onFlashChange]);

  // Mientras la fuente está marcada tras un clic, si llegan deltas que desplazan el flujo, la mantiene a la vista.
  useLayoutEffect(() => {
    if (flashed === null || typeof ResizeObserver === "undefined") return;
    const el = sourceElements.current.get(flashed);
    if (!el) return;

    const docTop = () => Math.round(el.getBoundingClientRect().top + window.scrollY);
    let prevTop = docTop();

    const observer = new ResizeObserver(() => {
      const nextTop = docTop();
      if (nextTop === prevTop) return;
      el.scrollIntoView({ block: "nearest", behavior: "auto" });
      prevTop = docTop();
    });

    observer.observe(document.body);
    const grid = el.closest("aside")?.parentElement;
    if (grid) observer.observe(grid);
    return () => observer.disconnect();
  }, [flashed]);

  const value = useMemo<CitationsValue>(
    () => ({
      sourceById,
      citationLabel: texts.citationLabel,
      target,
      flashed,
      point: setPointed,
      unpoint(t) {
        setPointed((prev) => (sameTarget(prev, t) ? null : prev));
      },
      focus: setFocused,
      blur(t) {
        setFocused((prev) => (sameTarget(prev, t) ? null : prev));
      },
      registerSource(id, el) {
        if (el) sourceElements.current.set(id, el);
        else sourceElements.current.delete(id);
      },
      jumpTo(id) {
        onJump();
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        sourceElements.current.get(id)?.scrollIntoView({
          block: "nearest",
          behavior: reduced ? "auto" : "smooth",
        });
        window.clearTimeout(flashTimer.current);
        onFlashChange?.(true);
        setFlashed(id);
        flashTimer.current = window.setTimeout(() => {
          setFlashed(null);
          onFlashChange?.(false);
        }, FLASH_DURATION_MS);
      },
    }),
    [sourceById, texts.citationLabel, target, flashed, onJump, onFlashChange],
  );

  return <CitationsContext value={value}>{children}</CitationsContext>;
}

export function useCitations(): CitationsValue {
  const value = useContext(CitationsContext);
  if (!value) {
    throw new Error("useCitations debe usarse dentro de CitationsProvider");
  }
  return value;
}
