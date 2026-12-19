import type { Page, Route } from "@playwright/test";

import type { SavedAnswer } from "../../src/lib/ask/saved-examples";

type Lang = "es" | "en";

// Una por pregunta de ejemplo, en el orden del diccionario.
export type Answers = readonly [SavedAnswer | null, SavedAnswer | null, SavedAnswer | null];

export const NO_ANSWERS: Answers = [null, null, null];

export const QUESTIONS = {
  es: [
    "¿Cómo declaro un parámetro de query opcional?",
    "¿Cómo comparto lógica entre endpoints con Depends?",
    "¿Cómo lanzo varios workers de Uvicorn?",
  ],
  en: [
    "How do I declare an optional query parameter?",
    "How do I share logic between endpoints with Depends?",
    "How do I run multiple Uvicorn workers?",
  ],
} as const;

function file(lang: Lang, answers: Answers) {
  return { examples: QUESTIONS[lang].map((question, i) => ({ question, answer: answers[i] })) };
}

// Responde `/examples/<lang>.json` con `respond`. Devuelve cuántas veces se pidió.
async function route(page: Page, lang: Lang, respond: (route: Route) => Promise<void>) {
  let requests = 0;
  await page.route(`**/examples/${lang}.json`, async (r) => {
    requests += 1;
    await respond(r);
  });
  return { count: () => requests };
}

export function mockExamples(page: Page, lang: Lang, answers: Answers = NO_ANSWERS) {
  return route(page, lang, (r) => r.fulfill({ json: file(lang, answers) }));
}

// Sostiene el archivo hasta que el test llame a `release`.
export async function holdExamples(page: Page, lang: Lang, answers: Answers = NO_ANSWERS) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requests = await route(page, lang, async (r) => {
    await gate;
    await r.fulfill({ json: file(lang, answers) });
  });
  return { ...requests, release };
}

// 404 con un cuerpo que, sin mirar el estado, parecería bueno.
export function failExamples(page: Page, lang: Lang, answers: Answers) {
  return route(page, lang, (r) => r.fulfill({ status: 404, json: file(lang, answers) }));
}

export function invalidExamples(page: Page, lang: Lang) {
  return route(page, lang, (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: '{"examples": [' }),
  );
}
