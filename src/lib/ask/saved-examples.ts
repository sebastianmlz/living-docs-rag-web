import { z } from "zod";

import type { Locale } from "@/lib/i18n/locales";

import { doneSchema, sourcesSchema } from "./events";

const savedAnswerSchema = z.object({
  savedAt: z.iso.date(),
  sources: sourcesSchema,
  text: z.string().min(1),
  done: doneSchema,
});

const savedExampleSchema = z.object({
  question: z.string().min(1),
  answer: savedAnswerSchema.nullable(),
});

const savedExamplesFileSchema = z.object({
  examples: z.array(savedExampleSchema),
});

export type SavedAnswer = z.infer<typeof savedAnswerSchema>;
export type SavedExample = z.infer<typeof savedExampleSchema>;

export function parseSavedExamples(data: unknown): SavedExample[] {
  return savedExamplesFileSchema.parse(data).examples;
}

export async function loadSavedExamples(
  lang: Locale,
): Promise<ReadonlyMap<string, SavedAnswer>> {
  try {
    const response = await fetch(`/examples/${lang}.json`);
    if (!response.ok) return new Map();
    const examples = parseSavedExamples(await response.json());
    const withAnswer = examples.filter(
      (example): example is { question: string; answer: SavedAnswer } =>
        example.answer !== null,
    );
    if (withAnswer.length === 0) return new Map();

    // Importa en diferido para no sumar el procesador de Markdown a la carga inicial de la portada.
    const { savedAnswerProblem } = await import("./saved-answer-check");
    const result = new Map<string, SavedAnswer>();
    for (const { question, answer } of withAnswer) {
      if (savedAnswerProblem(answer) === null) {
        result.set(question, answer);
      }
    }
    return result;
  } catch {
    return new Map();
  }
}
