import type { AskStreamEvent } from "./client";
import {
  type SavedAnswerProblem,
  savedAnswerProblem,
} from "./saved-answer-check";
import type { SavedAnswer, SavedExample } from "./saved-examples";

const REQUEST_INTERVAL_MS = 15_000;

export type CaptureResult = {
  saved: string[];
  skipped: string[];
  rejected: { question: string; reason: SavedAnswerProblem }[];
  stopped: { question: string; error: unknown } | null;
};

export type CaptureExamplesOptions = {
  examples: readonly SavedExample[];
  ask: (question: string) => AsyncIterable<AskStreamEvent>;
  wait: (ms: number) => Promise<void>;
  save: (index: number, answer: SavedAnswer) => Promise<void>;
  now: () => Date;
};

// Fecha local en formato AAAA-MM-DD (sin pasar por UTC).
function formatLocalDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function collectAnswer(
  stream: AsyncIterable<AskStreamEvent>,
  now: () => Date,
): Promise<SavedAnswer> {
  let sources: SavedAnswer["sources"] | null = null;
  let done: SavedAnswer["done"] | null = null;
  let text = "";

  for await (const event of stream) {
    switch (event.type) {
      case "sources":
        sources = event.data;
        break;
      case "delta":
        text += event.data.text;
        break;
      case "done":
        done = event.data;
        break;
    }
  }

  if (sources === null) {
    throw new Error("El stream terminó sin el evento sources");
  }
  if (done === null) {
    throw new Error("El stream terminó sin el evento done");
  }

  return { savedAt: formatLocalDate(now()), sources, text, done };
}

// Pide a la API solo los ejemplos sin respuesta, de a uno y con pausa entre pedidos.
// Guarda cada respuesta válida apenas llega; ante una falla de red/API se detiene sin reintentar.
export async function captureExamples({
  examples,
  ask,
  wait,
  save,
  now,
}: CaptureExamplesOptions): Promise<CaptureResult> {
  const saved: string[] = [];
  const skipped: string[] = [];
  const rejected: { question: string; reason: SavedAnswerProblem }[] = [];
  let stopped: { question: string; error: unknown } | null = null;
  let hasAsked = false;

  for (let index = 0; index < examples.length; index++) {
    const { question, answer: existing } = examples[index];
    if (existing !== null) {
      skipped.push(question);
      continue;
    }

    if (hasAsked) {
      await wait(REQUEST_INTERVAL_MS);
    }
    hasAsked = true;

    let answer: SavedAnswer;
    try {
      answer = await collectAnswer(ask(question), now);
    } catch (error) {
      stopped = { question, error };
      break;
    }

    const problem = savedAnswerProblem(answer);
    if (problem !== null) {
      rejected.push({ question, reason: problem });
      continue;
    }

    await save(index, answer);
    saved.push(question);
  }

  return { saved, skipped, rejected, stopped };
}
