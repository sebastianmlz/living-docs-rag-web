"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { splitSection } from "@/lib/ask/citations";
import { isCitationMarked, type MarkTarget } from "@/lib/ask/marking";
import { fill } from "@/lib/i18n/format";

import { useCitations } from "./citations-context";

type CitationProps = {
  id: number;
  occurrence: number;
};

export function Citation({ id, occurrence }: CitationProps) {
  const { sourceById, citationLabel, target, point, unpoint, focus, blur, jumpTo } =
    useCitations();
  const source = sourceById.get(id);
  if (!source) return `[${id}]`;
  const { title, trail } = splitSection(source.section, source.path);
  const citation: MarkTarget = { kind: "citation", id, occurrence };
  const marked = isCitationMarked(target, id, occurrence);

  return (
    <sup className="static align-baseline text-[length:inherit]">
      <Tooltip>
        <TooltipTrigger
          type="button"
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
          className="word group inline-flex h-9 min-w-9 cursor-pointer items-start justify-center align-middle focus-visible:outline-none"
        >
          <span className="flex h-[1.4em] min-w-[1.4em] items-center justify-center rounded-[4px] bg-muted px-1 text-[0.75em] font-semibold leading-none text-primary tabular-nums transition-colors duration-[var(--duration-fast)] group-data-[marked=true]:bg-highlight group-data-[marked=true]:text-foreground group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring motion-reduce:transition-none">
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
    </sup>
  );
}
