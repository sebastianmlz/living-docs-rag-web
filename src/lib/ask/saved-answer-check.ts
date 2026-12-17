import { citedIds } from "@/lib/markdown/cited-ids";

import { isNoAnswer } from "./no-answer";
import type { SavedAnswer } from "./saved-examples";

export type SavedAnswerProblem = "not_found" | "no_citations";

// Única regla de qué respuesta guardada sirve: la comparten el test de los
// archivos, la página y el script para que nunca discrepen.
export function savedAnswerProblem(
  answer: Pick<SavedAnswer, "text" | "sources" | "done">,
): SavedAnswerProblem | null {
  if (!answer.done.llm_called || isNoAnswer(answer.text)) {
    return "not_found";
  }

  const ids = new Set(answer.sources.map((source) => source.id));
  if (citedIds(answer.text, ids).size === 0) {
    return "no_citations";
  }

  return null;
}
