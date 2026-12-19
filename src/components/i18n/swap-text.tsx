"use client";

import { Fragment, useState } from "react";

import { useLanguageSwap } from "./language-provider";

const TOKEN_RE = /\s+|\S+/g;
const WHITESPACE_ONLY_RE = /^\s+$/;

type SwapTextProps = {
  text: string;
};

// Marca el texto para desvanecerlo al salir y, solo cuando cambia el idioma con movimiento, dividirlo en palabras.
export function SwapText({ text }: SwapTextProps) {
  const swap = useLanguageSwap();
  const swapId = swap?.id ?? 0;
  const animated = swap?.animated ?? false;

  const [prev, setPrev] = useState({ swapId, text });
  const [animatedSwapId, setAnimatedSwapId] = useState<number | null>(null);

  if (prev.swapId !== swapId || prev.text !== text) {
    const isAnimatedSwap = prev.swapId !== swapId && animated;
    setPrev({ swapId, text });
    setAnimatedSwapId(isAnimatedSwap ? swapId : null);
  }

  if (animatedSwapId === null) {
    return <span data-lang-text="">{text}</span>;
  }

  const tokens = text.match(TOKEN_RE) ?? [];
  return (
    <span data-lang-text="">
      {tokens.map((token, index) =>
        WHITESPACE_ONLY_RE.test(token) ? (
          <Fragment key={`${animatedSwapId}-${index}`}>{token}</Fragment>
        ) : (
          <span key={`${animatedSwapId}-${index}`} className="word">
            {token}
          </span>
        ),
      )}
    </span>
  );
}
