// Copia de `NO_ANSWER` en `src/ldr/generate/prompts.py` del backend (`living-docs-rag`).
export const NO_ANSWER =
  "No encontré esto en la documentación de FastAPI que tengo indexada. Prueba reformulando la pregunta o con términos más específicos.";

const PHRASE = NO_ANSWER.slice(0, -1);
const QUOTES = "\"'“”«»";
const TRIM_CHARS = `${QUOTES} .`;

// Normalización basada en `classify` de los evals del backend: quita énfasis
// de Markdown (`*`, `_`, `` ` ``), colapsa espacios y recorta comillas,
// espacios y puntos en los bordes.
function core(text: string): string {
  const normalized = text.replace(/[*_`]/g, "").replace(/\s+/g, " ");
  let start = 0;
  let end = normalized.length;
  while (start < end && TRIM_CHARS.includes(normalized.charAt(start))) {
    start++;
  }
  while (end > start && TRIM_CHARS.includes(normalized.charAt(end - 1))) {
    end--;
  }
  return normalized.slice(start, end);
}

export function isNoAnswer(text: string): boolean {
  return core(text) === PHRASE;
}

export function isNotFound(llmCalled: boolean, text: string): boolean {
  return !llmCalled || isNoAnswer(text);
}

export function couldBeNoAnswer(text: string): boolean {
  return PHRASE.startsWith(core(text));
}
