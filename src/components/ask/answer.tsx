"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect, useMemo } from "react";
import type { Options } from "react-markdown";

import type { AskSource } from "@/lib/ask/events";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { rehypeCitations } from "@/lib/markdown/rehype-citations";
import { rehypeWordFade } from "@/lib/markdown/rehype-word-fade";

type AnswerTexts = Pick<Dictionary["ask"], "copyCode" | "copied">;

type MarkdownAnswerProps = {
  text: string;
  texts: AnswerTexts;
  sources: AskSource[];
  onReady?: () => void;
};

// Carga diferida: evita incluir `react-markdown`, `remark-gfm` y `prism-react-renderer` en la hidratación inicial de la portada.
const MarkdownAnswer = dynamic(
  async () => {
    const [
      { default: Markdown },
      { default: remarkGfm },
      { markdownComponents, MarkdownCopyTextsProvider },
    ] = await Promise.all([
      import("react-markdown"),
      import("remark-gfm"),
      import("./markdown-components"),
    ]);
    const remarkPlugins = [remarkGfm];

    return function MarkdownAnswer({
      text,
      texts,
      sources,
      onReady,
    }: MarkdownAnswerProps) {
      useLayoutEffect(() => {
        onReady?.();
      }, [onReady]);

      const sourceIds = sources.map((source) => source.id).join(",");
      const rehypePlugins = useMemo<Options["rehypePlugins"]>(() => {
        const ids = sourceIds ? sourceIds.split(",").map(Number) : [];
        return [[rehypeCitations, { ids: new Set(ids) }], rehypeWordFade];
      }, [sourceIds]);
      const copyTexts = useMemo(
        () => ({ copyCode: texts.copyCode, copied: texts.copied }),
        [texts.copyCode, texts.copied],
      );

      return (
        <MarkdownCopyTextsProvider texts={copyTexts}>
          <Markdown
            remarkPlugins={remarkPlugins}
            rehypePlugins={rehypePlugins}
            components={markdownComponents}
          >
            {text}
          </Markdown>
        </MarkdownCopyTextsProvider>
      );
    };
  },
  { loading: () => null },
);

type AnswerProps = MarkdownAnswerProps & {
  busy: boolean;
};

export function Answer({ text, busy, texts, sources, onReady }: AnswerProps) {
  return (
    <section
      data-testid="answer"
      aria-busy={busy}
      className="answer min-w-0 break-words text-base leading-[1.6] text-foreground [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
    >
      <MarkdownAnswer
        text={text}
        texts={texts}
        sources={sources}
        onReady={onReady}
      />
    </section>
  );
}
