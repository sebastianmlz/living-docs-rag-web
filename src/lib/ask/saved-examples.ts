import { z } from "zod";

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
