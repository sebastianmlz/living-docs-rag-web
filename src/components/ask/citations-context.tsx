"use client";

import { createContext, type ReactNode, useContext, useMemo } from "react";

import type { AskSource } from "@/lib/ask/events";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type CitationsValue = {
  sourceById: ReadonlyMap<number, AskSource>;
  citationLabel: string;
};

const CitationsContext = createContext<CitationsValue | null>(null);

type CitationsProviderProps = {
  sources: AskSource[];
  texts: Pick<Dictionary["ask"], "citationLabel">;
  children: ReactNode;
};

export function CitationsProvider({
  sources,
  texts,
  children,
}: CitationsProviderProps) {
  const value = useMemo(
    () => ({
      sourceById: new Map(sources.map((source) => [source.id, source])),
      citationLabel: texts.citationLabel,
    }),
    [sources, texts.citationLabel],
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
