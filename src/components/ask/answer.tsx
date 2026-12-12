"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";

import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { rehypeWordFade } from "@/lib/markdown/rehype-word-fade";

type AnswerTexts = Pick<Dictionary["ask"], "copyCode" | "copied">;

type MarkdownAnswerProps = {
  text: string;
  texts: AnswerTexts;
};

// Carga diferida: evita incluir `react-markdown`, `remark-gfm` y `prism-react-renderer` en la hidratación inicial de la portada.
const MarkdownAnswer = dynamic(
  async () => {
    const [
      { default: Markdown },
      { default: remarkGfm },
      { createMarkdownComponents },
    ] = await Promise.all([
      import("react-markdown"),
      import("remark-gfm"),
      import("./markdown-components"),
    ]);
    const remarkPlugins = [remarkGfm];
    const rehypePlugins = [rehypeWordFade];

    return function MarkdownAnswer({ text, texts }: MarkdownAnswerProps) {
      const components = useMemo(
        () =>
          createMarkdownComponents({
            copyCode: texts.copyCode,
            copied: texts.copied,
          }),
        [texts.copyCode, texts.copied],
      );

      return (
        <Markdown
          remarkPlugins={remarkPlugins}
          rehypePlugins={rehypePlugins}
          components={components}
        >
          {text}
        </Markdown>
      );
    };
  },
  { loading: () => null },
);

type AnswerProps = {
  text: string;
  busy: boolean;
  texts: AnswerTexts;
};

export function Answer({ text, busy, texts }: AnswerProps) {
  return (
    <section
      data-testid="answer"
      aria-busy={busy}
      className="answer min-w-0 break-words text-base leading-[1.6] text-foreground [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
    >
      <MarkdownAnswer text={text} texts={texts} />
    </section>
  );
}
