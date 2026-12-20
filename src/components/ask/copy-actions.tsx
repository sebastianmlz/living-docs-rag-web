"use client";

import { useEffect, useRef, useState } from "react";

import { SwapText } from "@/components/i18n/swap-text";
import { Button } from "@/components/ui/button";
import { answerMarkdown } from "@/lib/ask/answer-markdown";
import type { AskSource } from "@/lib/ask/events";
import { shareUrl } from "@/lib/ask/share-link";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";

const FEEDBACK_MS = 2000;
const REANNOUNCE_MS = 50;

type CopyOutcome = "copied" | "failed";
type CopyStatus = "idle" | CopyOutcome;

type CopyButtonProps = {
  testId: string;
  label: string;
  copiedLabel: string;
  failedLabel: string;
  getText: () => string;
};

function CopyButton({
  testId,
  label,
  copiedLabel,
  failedLabel,
  getText,
}: CopyButtonProps) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const [announcement, setAnnouncement] = useState<CopyOutcome | null>(null);
  const announcedRef = useRef<CopyOutcome | null>(null);
  const mountedRef = useRef(true);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reannounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearTimers() {
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (reannounceTimerRef.current !== null) {
      clearTimeout(reannounceTimerRef.current);
      reannounceTimerRef.current = null;
    }
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, []);

  function report(outcome: CopyOutcome) {
    if (!mountedRef.current) return;
    clearTimers();
    setStatus(outcome);

    if (announcedRef.current !== null) {
      // Vaciar un momento la región `status` fuerza al lector de pantalla a anunciar copias seguidas.
      announcedRef.current = null;
      setAnnouncement(null);
      reannounceTimerRef.current = setTimeout(() => {
        reannounceTimerRef.current = null;
        if (!mountedRef.current) return;
        announcedRef.current = outcome;
        setAnnouncement(outcome);
      }, REANNOUNCE_MS);
    } else {
      announcedRef.current = outcome;
      setAnnouncement(outcome);
    }

    resetTimerRef.current = setTimeout(() => {
      resetTimerRef.current = null;
      if (!mountedRef.current) return;
      announcedRef.current = null;
      setStatus("idle");
      setAnnouncement(null);
    }, FEEDBACK_MS);
  }

  function handleClick() {
    let text: string;
    try {
      text = getText();
    } catch {
      report("failed");
      return;
    }

    const clipboard = navigator.clipboard;
    if (!clipboard?.writeText) {
      report("failed");
      return;
    }

    let writePromise: Promise<void>;
    try {
      writePromise = clipboard.writeText(text);
    } catch {
      report("failed");
      return;
    }

    writePromise.then(
      () => report("copied"),
      () => report("failed"),
    );
  }

  const outcomeLabel: Record<CopyOutcome, string> = {
    copied: copiedLabel,
    failed: failedLabel,
  };
  const announcementText = announcement ? outcomeLabel[announcement] : "";
  const reservedLabels = [label, copiedLabel, failedLabel];

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        data-testid={testId}
        onClick={handleClick}
        className={cn(
          "inline-grid h-9 justify-items-start px-2.5 text-sm font-normal transition-none hover:bg-muted dark:hover:bg-muted",
          status === "idle" ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {reservedLabels.map((reserved, index) => (
          <span
            key={index}
            aria-hidden="true"
            className="pointer-events-none invisible col-start-1 row-start-1 select-none"
          >
            {reserved}
          </span>
        ))}
        <span className="col-start-1 row-start-1">
          {status === "idle" ? <SwapText text={label} /> : outcomeLabel[status]}
        </span>
      </Button>
      <span role="status" className="sr-only">
        {announcementText}
      </span>
    </>
  );
}

type CopyActionsTexts = Pick<
  Dictionary["ask"],
  "copyAnswer" | "copyLink" | "copied" | "copyFailed" | "sourcesTitle"
>;

type CopyActionsProps = {
  question: string;
  text: string;
  sources: readonly AskSource[];
  cited: ReadonlySet<number> | null;
  texts: CopyActionsTexts;
};

export function CopyActions({
  question,
  text,
  sources,
  cited,
  texts,
}: CopyActionsProps) {
  return (
    <div className="-ml-2.5 mt-2 flex flex-wrap items-center gap-1">
      <CopyButton
        testId="copy-answer"
        label={texts.copyAnswer}
        copiedLabel={texts.copied}
        failedLabel={texts.copyFailed}
        getText={() =>
          answerMarkdown({
            question,
            text,
            sources,
            cited,
            sourcesTitle: texts.sourcesTitle,
          })
        }
      />
      <CopyButton
        testId="copy-link"
        label={texts.copyLink}
        copiedLabel={texts.copied}
        failedLabel={texts.copyFailed}
        getText={() => shareUrl(window.location.origin, question)}
      />
    </div>
  );
}
