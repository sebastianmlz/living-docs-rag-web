"use client";

import { splitSection } from "@/lib/ask/citations";
import { fill } from "@/lib/i18n/format";

import { useCitations } from "./citations-context";

type CitationProps = {
  id: number;
  occurrence: number;
};

export function Citation({ id, occurrence }: CitationProps) {
  const { sourceById, citationLabel } = useCitations();
  const source = sourceById.get(id);
  if (!source) return `[${id}]`;
  const { title } = splitSection(source.section, source.path);

  return (
    <sup className="static align-baseline text-[length:inherit]">
      <button
        type="button"
        data-testid="citation"
        data-source-id={id}
        data-occurrence={occurrence}
        aria-label={fill(citationLabel, { id, title })}
        className="word group inline-flex h-9 min-w-9 items-start justify-center align-middle focus-visible:outline-none"
      >
        <span className="flex h-[1.4em] min-w-[1.4em] items-center justify-center rounded-[4px] bg-muted px-1 text-[0.75em] font-semibold leading-none text-primary tabular-nums group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring">
          {id}
        </span>
      </button>
    </sup>
  );
}
