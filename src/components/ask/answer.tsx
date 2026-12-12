"use client";

import dynamic from "next/dynamic";

// Carga diferida: evita incluir `react-markdown` y `remark-gfm` en la hidratación inicial de la portada.
const MarkdownAnswer = dynamic(
  async () => {
    const [
      { default: Markdown },
      { default: remarkGfm },
      { markdownComponents },
    ] = await Promise.all([
      import("react-markdown"),
      import("remark-gfm"),
      import("./markdown-components"),
    ]);
    const remarkPlugins = [remarkGfm];

    return function MarkdownAnswer({ text }: { text: string }) {
      return (
        <Markdown remarkPlugins={remarkPlugins} components={markdownComponents}>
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
};

export function Answer({ text, busy }: AnswerProps) {
  return (
    <section
      data-testid="answer"
      aria-busy={busy}
      className="answer min-w-0 break-words text-base leading-[1.6] text-foreground [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
    >
      <MarkdownAnswer text={text} />
    </section>
  );
}
