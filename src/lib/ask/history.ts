import { z } from "zod";

import { sourcesSchema } from "./events";

export const HISTORY_KEY = "history";
export const HISTORY_LIMIT = 20;

const nonBlankString = z.string().refine((value) => value.trim().length > 0);

const historyEntrySchema = z.object({
  question: nonBlankString,
  savedAt: z.iso.date(),
  text: nonBlankString,
  sources: sourcesSchema,
});

export type HistoryEntry = z.infer<typeof historyEntrySchema>;

export function questionKey(question: string): string {
  return question.trim().replace(/\s+/g, " ").toLowerCase();
}

export function parseHistory(raw: string | null): HistoryEntry[] {
  if (raw === null) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) return [];

  const entries: HistoryEntry[] = [];
  const seen = new Set<string>();

  for (const item of parsed) {
    const result = historyEntrySchema.safeParse(item);
    if (!result.success) continue;

    const key = questionKey(result.data.question);
    if (seen.has(key)) continue;

    seen.add(key);
    entries.push(result.data);
    if (entries.length === HISTORY_LIMIT) break;
  }

  return entries;
}

export function addEntry(
  entries: readonly HistoryEntry[],
  entry: HistoryEntry,
): HistoryEntry[] {
  return [entry, ...removeEntry(entries, entry.question)].slice(
    0,
    HISTORY_LIMIT,
  );
}

export function removeEntry(
  entries: readonly HistoryEntry[],
  question: string,
): HistoryEntry[] {
  const target = questionKey(question);
  return entries.filter((item) => questionKey(item.question) !== target);
}
