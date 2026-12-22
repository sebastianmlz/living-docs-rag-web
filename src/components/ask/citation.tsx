"use client";

import { useState } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { plainSection } from "@/lib/ask/citations";
import { isCitationMarked, type MarkTarget } from "@/lib/ask/marking";
import { fill } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";

import { useCitations } from "./citations-context";

const TARGET_CLASS =
  "inline-flex h-9 min-w-9 items-start justify-center align-middle";
const PILL_CLASS =
  "flex h-[1.4em] min-w-[1.4em] items-center justify-center rounded-[4px] bg-muted px-1 text-[0.75em] font-semibold leading-none tabular-nums transition-colors duration-[var(--duration-fast)] motion-reduce:transition-none";

type CitationProps = {
  id: number;
  occurrence: number;
};

export function Citation({ id, occurrence }: CitationProps) {
  const {
    sourceById,
    active,
    lang,
    citationLabel,
    target,
    point,
    unpoint,
    focus,
    blur,
    jumpTo,
  } = useCitations();
  const [mountedInactive] = useState(() => !active);
  const source = sourceById.get(id);
  if (!source) return `[${id}]`;

  let content;
  if (active) {
    const { title, trail } = plainSection(source.section, source.path);
    const citation: MarkTarget = { kind: "citation", id, occurrence };
    const marked = isCitationMarked(target, id, occurrence);
    content = (
      <Tooltip>
        <TooltipTrigger
          type="button"
          lang={lang}
          data-testid="citation"
          data-source-id={id}
          data-occurrence={occurrence}
          data-marked={marked ? "true" : undefined}
          aria-label={fill(citationLabel, { id, title })}
          onPointerEnter={() => point(citation)}
          onPointerLeave={() => unpoint(citation)}
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible")) focus(citation);
          }}
          onBlur={() => blur(citation)}
          onClick={() => jumpTo(id)}
          className={cn(
            TARGET_CLASS,
            "group cursor-pointer focus-visible:outline-none",
          )}
        >
          <span
            className={cn(
              PILL_CLASS,
              "text-primary group-data-[marked=true]:bg-highlight group-data-[marked=true]:text-foreground group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring",
              mountedInactive && "starting:text-muted-foreground",
            )}
          >
            {id}
          </span>
        </TooltipTrigger>
        <TooltipContent data-testid="citation-tooltip" side="top">
          <p className="font-semibold text-popover-foreground wrap-anywhere">
            {title}
          </p>
          {trail && (
            <p className="mt-0.5 text-muted-foreground wrap-anywhere">
              {trail}
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    );
  } else {
    content = (
      <span
        data-testid="citation"
        data-source-id={id}
        data-occurrence={occurrence}
        className={TARGET_CLASS}
      >
        <span className={cn(PILL_CLASS, "text-muted-foreground")}>{id}</span>
      </span>
    );
  }

  return (
    // `.word` vive en `<sup>` para que el fundido no se repita al pasar de `<span>` a botón.
    <sup className="word static align-baseline text-[length:inherit]">
      {content}
    </sup>
  );
}
