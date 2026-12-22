"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect, useMemo } from "react";
import type { Options } from "react-markdown";

import type { AskSource } from "@/lib/ask/events";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/locales";
import { separateFenceCitations } from "@/lib/markdown/fences";
import { rehypeCitations } from "@/lib/markdown/rehype-citations";
import { rehypeWordFade } from "@/lib/markdown/rehype-word-fade";

type AnswerTexts = Pick<Dictionary["ask"], "copyCode" | "copied" | "footnotes">;

type MarkdownAnswerProps = {
  text: string;
  texts: AnswerTexts;
  uiLang: Locale;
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
      uiLang,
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
        () => ({ copyCode: texts.copyCode, copied: texts.copied, lang: uiLang }),
        [texts.copyCode, texts.copied, uiLang],
      );
      // El título de las notas al pie lo agrega la librería, en inglés y solo para lectores de pantalla.
      const remarkRehypeOptions = useMemo<Options["remarkRehypeOptions"]>(
        () => ({
          footnoteLabel: texts.footnotes,
          footnoteLabelProperties: { className: ["sr-only"], lang: uiLang },
        }),
        [texts.footnotes, uiLang],
      );

      return (
        <MarkdownCopyTextsProvider texts={copyTexts}>
          <Markdown
            remarkPlugins={remarkPlugins}
            remarkRehypeOptions={remarkRehypeOptions}
            rehypePlugins={rehypePlugins}
            components={markdownComponents}
          >
            {separateFenceCitations(text)}
          </Markdown>
        </MarkdownCopyTextsProvider>
      );
    };
  },
  { loading: () => null },
);

type AnswerProps = MarkdownAnswerProps & {
  busy: boolean;
  contentLang?: Locale;
};

export function Answer({
  text,
  busy,
  texts,
  uiLang,
  contentLang,
  sources,
  onReady,
}: AnswerProps) {
  return (
    <section
      data-testid="answer"
      lang={contentLang}
      aria-busy={busy}
      className="answer min-w-0 break-words text-base leading-[1.6] text-foreground [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
    >
      <MarkdownAnswer
        text={text}
        texts={texts}
        uiLang={uiLang}
        sources={sources}
        onReady={onReady}
      />
    </section>
  );
}
