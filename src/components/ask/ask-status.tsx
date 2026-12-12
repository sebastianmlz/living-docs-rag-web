"use client";

import { useMemo } from "react";

import {
  AiStatus,
  AiStatusIcon,
  type AiStatusStateConfig,
} from "@/components/ui/ai-status";
import { fill } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

import { useElapsed } from "./use-elapsed";

export type AskStatusPhase = "searching" | "generating";

type AskStatusTexts = Pick<
  Dictionary["ask"],
  "searching" | "generating" | "elapsed"
>;

type AskStatusProps = {
  phase: AskStatusPhase;
  startedAt: number;
  texts: AskStatusTexts;
};

export function AskStatus({ phase, startedAt, texts }: AskStatusProps) {
  const seconds = useElapsed(startedAt, true);
  const label = phase === "searching" ? texts.searching : texts.generating;

  const states = useMemo<Record<AskStatusPhase, AiStatusStateConfig>>(
    () => ({
      searching: {
        label: texts.searching,
        icon: <AiStatusIcon state="researching" />,
      },
      generating: {
        label: texts.generating,
        icon: <AiStatusIcon state="writing" />,
      },
    }),
    [texts.searching, texts.generating],
  );

  return (
    <div data-testid="ask-status">
      <span role="status" className="sr-only">
        {label}
      </span>
      <AiStatus
        aria-hidden="true"
        state={phase}
        states={states}
        timer={false}
        detail={fill(texts.elapsed, { seconds })}
      />
    </div>
  );
}
