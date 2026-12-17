import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { en } from "@/lib/i18n/dictionaries/en";
import { es } from "@/lib/i18n/dictionaries/es";

import { NO_ANSWER } from "./no-answer";
import { savedAnswerProblem } from "./saved-answer-check";
import { loadSavedExamples, parseSavedExamples } from "./saved-examples";

const source = {
  id: 1,
  section: "Query Parameters > Optional parameters",
  url: "https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters",
  path: "tutorial/query-params.md",
};

const done = {
  retrieval_ms: 712,
  llm_called: true,
  model: "gemini-flash",
};

const answer = {
  savedAt: "2026-12-17",
  sources: [source],
  text: "Usa `None` como valor por defecto [1].",
  done,
};

const examples = [
  { question: "¿Primera?", answer },
  { question: "¿Segunda?", answer: null },
];

function withAnswer(changes: Record<string, unknown>) {
  return {
    examples: [{ question: "¿Primera?", answer: { ...answer, ...changes } }],
  };
}

// `undefined` quita la clave, como en un JSON al que le falta el campo.
function asJson(data: unknown): unknown {
  return JSON.parse(JSON.stringify(data));
}

describe("parseSavedExamples", () => {
  it("CA-11: devuelve las preguntas y sus respuestas, o null, en orden", () => {
    expect(parseSavedExamples(asJson({ examples }))).toEqual(examples);
  });

  it.each([
    ["no es un objeto", null],
    ["falta examples", {}],
    ["examples no es una lista", { examples: {} }],
    ["falta question", { examples: [{ answer: null }] }],
    ["falta answer", { examples: [{ question: "¿Primera?" }] }],
    ["falta savedAt", withAnswer({ savedAt: undefined })],
    ["falta sources", withAnswer({ sources: undefined })],
    ["falta text", withAnswer({ text: undefined })],
    ["falta done", withAnswer({ done: undefined })],
    [
      "a una fuente le falta url",
      withAnswer({ sources: [{ ...source, url: undefined }] }),
    ],
    [
      "a done le falta llm_called",
      withAnswer({ done: { ...done, llm_called: undefined } }),
    ],
    [
      "a done le falta retrieval_ms",
      withAnswer({ done: { ...done, retrieval_ms: undefined } }),
    ],
    ["text está vacío", withAnswer({ text: "" })],
    ["savedAt está vacío", withAnswer({ savedAt: "" })],
    ["savedAt va al revés", withAnswer({ savedAt: "17-12-2026" })],
    ["savedAt usa barras", withAnswer({ savedAt: "2026/12/17" })],
    ["savedAt no tiene ceros", withAnswer({ savedAt: "2027-1-1" })],
    ["savedAt trae la hora", withAnswer({ savedAt: "2026-12-17T10:00:00Z" })],
    ["savedAt trae texto antes", withAnswer({ savedAt: "el 2026-12-17" })],
  ])("CA-11: lanza si %s", (_label, data) => {
    expect(() => parseSavedExamples(asJson(data))).toThrow();
  });
});

describe.each([
  ["es", es],
  ["en", en],
] as const)("public/examples/%s.json", (lang, dictionary) => {
  function read() {
    const file = resolve(process.cwd(), "public", "examples", `${lang}.json`);
    return parseSavedExamples(JSON.parse(readFileSync(file, "utf8")));
  }

  it("CA-11: tiene las preguntas del diccionario, en el mismo orden", () => {
    const questions: string[] = [];
    for (const example of read()) questions.push(example.question);

    expect(questions).toEqual([...dictionary.ask.examples.questions]);
  });

  it("CA-11: cada respuesta guardada sirve", () => {
    for (const example of read()) {
      if (example.answer === null) continue;

      expect(savedAnswerProblem(example.answer), example.question).toBeNull();
    }
  });
});

describe("loadSavedExamples", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function serve(body: string, status = 200) {
    const fetchMock = vi.fn(async (url: string) => {
      void url;
      return new Response(body, { status });
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it.each(["es", "en"] as const)(
    "CA-9: pide el archivo de %s y devuelve solo las preguntas con respuesta",
    async (lang) => {
      const fetchMock = serve(JSON.stringify({ examples }));

      const loaded = await loadSavedExamples(lang);

      expect([...loaded]).toEqual([["¿Primera?", answer]]);
      expect(fetchMock.mock.calls[0][0]).toBe(`/examples/${lang}.json`);
    },
  );

  it("CA-9: deja afuera solo las respuestas que no sirven", async () => {
    serve(
      JSON.stringify({
        examples: [
          { question: "¿Frase?", answer: { ...answer, text: NO_ANSWER } },
          { question: "¿Sin citas?", answer: { ...answer, text: "Sin citar." } },
          { question: "¿Buena?", answer },
          { question: "¿Sin LLM?", answer: { ...answer, done: { ...done, llm_called: false } } },
        ],
      }),
    );

    expect([...(await loadSavedExamples("es"))]).toEqual([["¿Buena?", answer]]);
  });

  it.each([
    ["responde 404", JSON.stringify({ examples }), 404],
    ["responde 500", JSON.stringify({ examples }), 500],
    ["trae JSON roto", '{"examples": [', 200],
    ["no cumple el formato", JSON.stringify({ examples: [{ answer }] }), 200],
  ])("CA-9: devuelve un mapa vacío si el archivo %s", async (_label, body, status) => {
    serve(body, status);

    expect((await loadSavedExamples("es")).size).toBe(0);
  });

  it("CA-9: devuelve un mapa vacío con la red caída, sin rechazar", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network error")));

    expect((await loadSavedExamples("es")).size).toBe(0);
  });
});
