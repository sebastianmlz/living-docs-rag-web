"use client";

type AnswerProps = {
  text: string;
  busy: boolean;
};

export function Answer({ text, busy }: AnswerProps) {
  return (
    <section
      data-testid="answer"
      aria-busy={busy}
      className="answer whitespace-pre-wrap text-base leading-[1.6] text-foreground"
    >
      {text}
    </section>
  );
}
