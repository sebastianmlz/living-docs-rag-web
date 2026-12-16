"use client";

import { useMemo } from "react";

import {
  AiStatus,
  AiStatusIcon,
  type AiStatusStateConfig,
} from "@/components/ui/ai-status";
import type { StatusPhase } from "@/lib/ask/status";
import { fill } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

import { useElapsed } from "./use-elapsed";

type AskStatusTexts = Pick<
  Dictionary["ask"],
  "waking" | "searching" | "generating" | "elapsed"
>;

type AskStatusProps = {
  phase: StatusPhase;
  startedAt: number;
  texts: AskStatusTexts;
};

export function AskStatus({ phase, startedAt, texts }: AskStatusProps) {
  const seconds = useElapsed(startedAt, true);

  const states = useMemo<Record<StatusPhase, AiStatusStateConfig>>(
    () => ({
      waking: {
        label: texts.waking,
        icon: <AiStatusIcon state="thinking" />,
      },
      searching: {
        label: texts.searching,
        icon: <AiStatusIcon state="researching" />,
      },
      generating: {
        label: texts.generating,
        icon: <AiStatusIcon state="writing" />,
      },
    }),
    [texts.waking, texts.searching, texts.generating],
  );

  return (
    <div data-testid="ask-status">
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
