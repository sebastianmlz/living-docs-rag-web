"use client";

import { type CSSProperties, useId } from "react";

import { SwapText } from "@/components/i18n/swap-text";
import { plainSection, safeUrl } from "@/lib/ask/citations";
import type { AskSource } from "@/lib/ask/events";
import { isSourceMarked, type MarkTarget } from "@/lib/ask/marking";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";

import { useCitations } from "./citations-context";

const MARKER_TEXT =
  "transition-colors duration-[var(--duration-fast)] group-data-[marked=true]:text-foreground motion-reduce:transition-none";

type SourceListProps = {
  sources: AskSource[];
  title: string;
  texts: Pick<Dictionary["ask"], "uncited">;
  cited: ReadonlySet<number> | null;
};

export function SourceList({ sources, title, texts, cited }: SourceListProps) {
  const headingId = useId();

  // Al margen derecho (50vw − 34ch) le restamos 2rem de separación y 1.5rem de borde exterior.
  return (
    <aside
      data-testid="sources"
      aria-labelledby={headingId}
      className="sources-in mt-8 border-t border-border pt-6 xl:col-start-2 xl:row-start-1 xl:mt-0 xl:ml-8 xl:w-64 xl:max-w-[calc(50vw-34ch-3.5rem)] xl:border-0 xl:pt-0"
    >
      {/* Desde 1280px la caja y las fuentes van en columnas distintas: no se descuenta la caja; se reserva el pie y se mantiene al menos 20rem (hasta 100svh − 3rem). */}
      <div className="xl:sticky xl:top-6 xl:flex xl:max-h-[min(calc(100svh-3rem),max(20rem,calc(100svh-13rem)))] xl:flex-col">
        <h3 id={headingId} className="text-base font-semibold leading-[1.6]">
          <SwapText text={title} />
        </h3>
        <ol
          role="list"
          data-testid="sources-list"
          className="mt-2 space-y-3 leading-6 xl:min-h-0 xl:overflow-y-auto xl:py-1 xl:pr-1"
        >
          {sources.map((source, index) => (
            <SourceItem
              key={source.id}
              index={index}
              source={source}
              cited={cited?.has(source.id)}
              uncitedLabel={texts.uncited}
            />
          ))}
        </ol>
      </div>
    </aside>
  );
}

type SourceItemProps = {
  index: number;
  source: AskSource;
  cited: boolean | undefined;
  uncitedLabel: string;
};

function SourceItem({ index, source, cited, uncitedLabel }: SourceItemProps) {
  const descId = useId();
  const uncited = cited === false;
  const { target, flashed, point, unpoint, focus, blur, registerSource } =
    useCitations();
  const { id } = source;
  const { title, trail } = plainSection(source.section, source.path);
  const href = safeUrl(source.url);
  const item: MarkTarget = { kind: "source", id };
  const marked = isSourceMarked(target, flashed, id);

  return (
    <li
      data-testid={`source-${id}`}
      data-marked={marked ? "true" : undefined}
      data-cited={cited}
      ref={(el) => registerSource(id, el)}
      onPointerEnter={() => point(item)}
      onPointerLeave={() => unpoint(item)}
      style={{ "--source-index": index } as CSSProperties}
      className="source-in group flex scroll-mt-6 scroll-mb-[calc(var(--composer-space,8rem)+1rem)] items-start gap-2 rounded-[4px] p-1 transition-colors duration-[var(--duration-fast)] data-[marked=true]:bg-highlight motion-reduce:transition-none"
    >
      <span
        className={cn(
          "mt-2.5 flex h-[1.4em] min-w-[1.4em] shrink-0 items-center justify-center rounded-[4px] text-[0.75em] font-semibold tabular-nums group-data-[marked=true]:bg-transparent",
          uncited
            ? "border border-border px-0.75 text-muted-foreground"
            : "bg-muted px-1 text-primary",
          MARKER_TEXT,
        )}
      >
        {id}
      </span>
      <div className="min-w-0 wrap-anywhere">
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-describedby={uncited ? descId : undefined}
            onFocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) focus(item);
            }}
            onBlur={() => blur(item)}
            className={cn(
              "block w-fit min-w-9 rounded-[2px] py-1.5 underline underline-offset-[0.2em] hover:decoration-2",
              uncited ? "text-muted-foreground" : "text-primary",
              MARKER_TEXT,
            )}
          >
            {title}
          </a>
        ) : (
          <span
            aria-describedby={uncited ? descId : undefined}
            className={cn("block py-1.5", uncited && "text-muted-foreground", MARKER_TEXT)}
          >
            {title}
          </span>
        )}
        {trail && (
          <p
            data-testid="source-trail"
            className={cn("text-sm leading-[1.4] text-muted-foreground", MARKER_TEXT)}
          >
            {trail}
          </p>
        )}
        {uncited && <span id={descId} hidden>{uncitedLabel}</span>}
      </div>
    </li>
  );
}
