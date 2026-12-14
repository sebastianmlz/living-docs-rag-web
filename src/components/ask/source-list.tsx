"use client";

import { useId } from "react";

import { safeUrl, splitSection } from "@/lib/ask/citations";
import type { AskSource } from "@/lib/ask/events";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

type SourceListProps = {
  sources: AskSource[];
  texts: Pick<Dictionary["ask"], "sourcesTitle" | "uncited">;
};

export function SourceList({ sources, texts }: SourceListProps) {
  const headingId = useId();

  // Al margen derecho (50vw − 34ch) le restamos 2rem de separación y 1.5rem de borde exterior.
  return (
    <aside
      data-testid="sources"
      aria-labelledby={headingId}
      className="sources-in mt-8 border-t border-border pt-6 xl:col-start-2 xl:row-start-1 xl:mt-0 xl:ml-8 xl:w-64 xl:max-w-[calc(50vw-34ch-3.5rem)] xl:border-0 xl:pt-0"
    >
      <div className="xl:sticky xl:top-6 xl:flex xl:max-h-[calc(100svh-var(--composer-space,6rem)-9rem)] xl:flex-col">
        <h3 id={headingId} className="text-base font-semibold leading-[1.6]">
          {texts.sourcesTitle}
        </h3>
        <ol
          role="list"
          data-testid="sources-list"
          className="mt-2 space-y-3 leading-6 xl:min-h-0 xl:overflow-y-auto xl:py-1 xl:pr-1"
        >
          {sources.map((source) => (
            <SourceItem key={source.id} source={source} />
          ))}
        </ol>
      </div>
    </aside>
  );
}

function SourceItem({ source }: { source: AskSource }) {
  const { title, trail } = splitSection(source.section, source.path);
  const href = safeUrl(source.url);

  return (
    <li data-testid={`source-${source.id}`} className="flex items-start gap-2">
      <span className="mt-2.5 flex h-[1.4em] min-w-[1.4em] shrink-0 items-center justify-center rounded-[4px] bg-muted px-1 text-[0.75em] font-semibold text-primary tabular-nums">
        {source.id}
      </span>
      <div className="min-w-0 wrap-anywhere">
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-fit min-w-9 rounded-[2px] py-1.5 text-primary underline underline-offset-[0.2em] hover:decoration-2"
          >
            {title}
          </a>
        ) : (
          <span className="block py-1.5">{title}</span>
        )}
        {trail && (
          <p
            data-testid="source-trail"
            className="text-sm leading-[1.4] text-muted-foreground"
          >
            {trail}
          </p>
        )}
      </div>
    </li>
  );
}
