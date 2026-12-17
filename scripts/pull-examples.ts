// Llena las respuestas faltantes de public/examples/{es,en}.json preguntando a la API.
//
// Uso: pnpm examples:pull                                      → pide solo las que faltan a producción
//      pnpm examples:pull --reset                              → vacía todas primero y vuelve a pedir
//      API_URL=http://127.0.0.1:8000 EXAMPLES_DIR=... pnpm examples:pull
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import {
  captureExamples,
  type CaptureResult,
} from "@/lib/ask/capture-examples";
import { AskFailure, streamAsk } from "@/lib/ask/client";
import type { SavedAnswerProblem } from "@/lib/ask/saved-answer-check";
import {
  parseSavedExamples,
  type SavedExample,
} from "@/lib/ask/saved-examples";
import { LOCALES, type Locale } from "@/lib/i18n/locales";

const DEFAULT_API_URL = "https://living-docs-rag-api.onrender.com";
const DEFAULT_EXAMPLES_DIR = "public/examples";

type LocaleFile = {
  lang: Locale;
  examples: SavedExample[];
};

function parseArgs(argv: readonly string[]): { reset: boolean } {
  let reset = false;
  for (const arg of argv) {
    if (arg === "--") continue;
    if (arg === "--reset") {
      reset = true;
      continue;
    }
    throw new Error(
      `Opción desconocida: ${arg}. Uso: pnpm examples:pull [--reset]`,
    );
  }
  return { reset };
}

async function writeLocaleFile(
  examplesDir: string,
  lang: Locale,
  examples: readonly SavedExample[],
): Promise<void> {
  await writeFile(
    join(examplesDir, `${lang}.json`),
    `${JSON.stringify({ examples }, null, 2)}\n`,
  );
}

function describeProblem(reason: SavedAnswerProblem): string {
  switch (reason) {
    case "not_found":
      return "la documentación no respondió la pregunta (no encontrado)";
    case "no_citations":
      return "la respuesta no cita ninguna de sus fuentes";
  }
}

function describeError(error: unknown): string {
  if (error instanceof AskFailure) {
    switch (error.kind) {
      case "http":
        return `HTTP ${error.status ?? "?"}${error.code ? ` (${error.code})` : ""}`;
      case "api_error":
        return `error de la API (${error.code ?? "sin código"})`;
      case "network":
        return "error de red";
      case "invalid_event":
        return "evento SSE inválido";
      case "incomplete":
        return "stream incompleto";
    }
  }
  if (error instanceof Error) return error.message;
  return String(error);
}

function isRateLimited(error: unknown): boolean {
  return (
    error instanceof AskFailure &&
    error.kind === "http" &&
    error.status === 429
  );
}

function printSummary(
  files: readonly LocaleFile[],
  result: CaptureResult,
): boolean {
  console.log(
    `\nGuardadas: ${result.saved.length} (ya tenían respuesta: ${result.skipped.length}).`,
  );

  const rejectedReasons = new Map(
    result.rejected.map((item) => [item.question, item.reason]),
  );
  const missing: { lang: Locale; question: string; reason: string }[] = [];

  for (const { lang, examples } of files) {
    for (const example of examples) {
      if (example.answer !== null) continue;

      const rejectedReason = rejectedReasons.get(example.question);
      let reason: string;
      if (rejectedReason !== undefined) {
        reason = describeProblem(rejectedReason);
      } else if (result.stopped?.question === example.question) {
        reason = describeError(result.stopped.error);
      } else {
        reason = "no se pidió porque la corrida se detuvo antes";
      }
      missing.push({ lang, question: example.question, reason });
    }
  }

  if (missing.length === 0) return true;

  console.error(`\nFaltan ${missing.length}:`);
  for (const item of missing) {
    console.error(`- [${item.lang}] ${item.question} — ${item.reason}`);
  }
  if (result.stopped && isRateLimited(result.stopped.error)) {
    console.error(
      "\nSe alcanzó el límite diario (HTTP 429). Vuelve a correr `pnpm examples:pull` mañana (sin --reset) para pedir solo las que faltan.",
    );
  }
  return false;
}

async function main(): Promise<void> {
  const { reset } = parseArgs(process.argv.slice(2));
  const apiUrl = process.env.API_URL ?? DEFAULT_API_URL;
  const examplesDir = resolve(
    process.cwd(),
    process.env.EXAMPLES_DIR ?? DEFAULT_EXAMPLES_DIR,
  );

  // `streamAsk` lee `NEXT_PUBLIC_API_URL` en cada llamada.
  process.env.NEXT_PUBLIC_API_URL = apiUrl;

  const files: LocaleFile[] = await Promise.all(
    LOCALES.map(async (lang) => {
      const raw = await readFile(join(examplesDir, `${lang}.json`), "utf8");
      return { lang, examples: parseSavedExamples(JSON.parse(raw)) };
    }),
  );

  if (reset) {
    for (const file of files) {
      file.examples = file.examples.map(({ question }) => ({
        question,
        answer: null,
      }));
      await writeLocaleFile(examplesDir, file.lang, file.examples);
    }
  }

  // Recorre `es` y luego `en` en una sola lista para respetar la espera entre idiomas.
  const entries = files.flatMap((file) =>
    file.examples.map((example, localIndex) => ({ file, localIndex, example })),
  );

  const today = new Date().toISOString().slice(0, 10);
  const result = await captureExamples({
    examples: entries.map((entry) => entry.example),
    ask: streamAsk,
    wait: (ms) => delay(ms),
    today,
    async save(index, answer) {
      const { file, localIndex, example } = entries[index];
      file.examples[localIndex] = { question: example.question, answer };
      await writeLocaleFile(examplesDir, file.lang, file.examples);
      console.log(`[${file.lang}] Guardada: ${example.question}`);
    },
  });

  if (!printSummary(files, result)) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
