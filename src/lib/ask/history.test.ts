import { describe, expect, it } from "vitest";

import {
  addEntry,
  HISTORY_LIMIT,
  type HistoryEntry,
  parseHistory,
  questionKey,
  removeEntry,
} from "./history";

const source = {
  id: 1,
  section: "Path Parameters",
  url: "https://fastapi.tiangolo.com/tutorial/path-params/",
  path: "tutorial/path-params.md",
};

function entry(n: number, overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    question: `Pregunta ${n}`,
    savedAt: "2026-12-19",
    text: `Respuesta ${n} [1]`,
    sources: [source],
    ...overrides,
  };
}

function raw(items: unknown[]): string {
  return JSON.stringify(items);
}

describe("questionKey", () => {
  it("CA-2: mayúsculas, extremos y espacios de más dan lo mismo", () => {
    const key = questionKey("how to use path params?");
    expect(questionKey("  How TO use   path\tparams?  ")).toBe(key);
    expect(questionKey("How to use\n path\n\nparams?")).toBe(key);
  });

  it("CA-2: un acento o un signo distinto no es la misma pregunta", () => {
    expect(questionKey("¿Qué es esto?")).not.toBe(questionKey("¿Que es esto?"));
    expect(questionKey("¿Qué es esto?")).not.toBe(questionKey("¿Qué es esto"));
    expect(questionKey("hola")).not.toBe(questionKey("ho la"));
  });
});

describe("parseHistory", () => {
  it.each([null, "{", "{}", "3", '"texto"', "null"])(
    "CA-10: %s da una lista vacía sin lanzar",
    (value) => {
      expect(parseHistory(value)).toEqual([]);
    },
  );

  it("CA-10: devuelve las entradas válidas en orden", () => {
    const entries = [entry(1), entry(2), entry(3)];
    expect(parseHistory(raw(entries))).toEqual(entries);
  });

  it.each([
    ["sin text", { ...entry(2), text: undefined }],
    ["con text vacío", entry(2, { text: "" })],
    ["con text de solo espacios", entry(2, { text: "   " })],
    ["con text de solo saltos de línea", entry(2, { text: "\n\n" })],
    ["con text de espacios, tabs y saltos", entry(2, { text: " \t\r\n " })],
    ["con question vacía", entry(2, { question: "" })],
    ["con question de solo espacios", entry(2, { question: "   \n " })],
    ["con savedAt mal escrito", entry(2, { savedAt: "19/12/2026" })],
    ["con savedAt sin ceros", entry(2, { savedAt: "2026-1-5" })],
    ["con una fuente rota", { ...entry(2), sources: [{ id: "x" }] }],
    ["sin sources", { ...entry(2), sources: undefined }],
    ["que no es un objeto", "texto"],
  ])("CA-10: descarta la entrada %s y conserva las otras en orden", (_, bad) => {
    const result = parseHistory(raw([entry(1), bad, entry(3)]));
    expect(result).toEqual([entry(1), entry(3)]);
  });

  it("CA-10: un text que sí sirve se devuelve tal cual, sin recortarlo", () => {
    const padded = entry(2, { text: "  Respuesta con espacios [1].\n\n" });
    expect(parseHistory(raw([entry(1), padded]))).toEqual([entry(1), padded]);
  });

  it("CA-10: con dos entradas de la misma pregunta queda la primera", () => {
    const first = entry(1, { question: "Hola Mundo", text: "primera" });
    const second = entry(2, { question: "  hola   mundo ", text: "segunda" });
    expect(parseHistory(raw([first, entry(3), second]))).toEqual([
      first,
      entry(3),
    ]);
  });

  it("CA-10: si la primera repetida está dañada, queda la segunda", () => {
    const broken = entry(1, { question: "Hola", text: "" });
    const good = entry(2, { question: "hola", text: "buena" });
    expect(parseHistory(raw([broken, good]))).toEqual([good]);
  });

  it("CA-3: con 25 válidas quedan las 20 primeras", () => {
    const entries = Array.from({ length: 25 }, (_, i) => entry(i + 1));
    const result = parseHistory(raw(entries));
    expect(result).toHaveLength(HISTORY_LIMIT);
    expect(result).toEqual(entries.slice(0, 20));
  });

  it("CA-3: el tope se aplica después de descartar las dañadas", () => {
    const entries = Array.from({ length: 22 }, (_, i) =>
      i === 0 ? entry(1, { text: "" }) : entry(i + 1),
    );
    const result = parseHistory(raw(entries));
    expect(result).toEqual(entries.slice(1, 21));
  });
});

describe("addEntry", () => {
  it("CA-1: la nueva queda primera", () => {
    const list = [entry(1), entry(2)];
    expect(addEntry(list, entry(3))).toEqual([entry(3), entry(1), entry(2)]);
  });

  it("CA-2: reemplaza a la misma pregunta con el texto nuevo y queda primera", () => {
    const list = [entry(1), entry(2), entry(3)];
    const again = entry(3, {
      question: "  PREGUNTA   3 ",
      text: "Texto nuevo",
      savedAt: "2026-12-20",
    });
    const result = addEntry(list, again);
    expect(result).toEqual([again, entry(1), entry(2)]);
    expect(result).toHaveLength(3);
  });

  it("CA-3: con 20 entradas sale la más vieja", () => {
    const list = Array.from({ length: 20 }, (_, i) => entry(i + 1));
    const result = addEntry(list, entry(21));
    expect(result).toHaveLength(HISTORY_LIMIT);
    expect(result[0]).toEqual(entry(21));
    expect(result[19]).toEqual(entry(19));
    expect(result).not.toContainEqual(entry(20));
  });

  it("CA-3: con 20 entradas, repetir una pregunta no saca ninguna otra", () => {
    const list = Array.from({ length: 20 }, (_, i) => entry(i + 1));
    const result = addEntry(list, entry(20, { text: "nuevo" }));
    expect(result).toHaveLength(HISTORY_LIMIT);
    expect(result[0].text).toBe("nuevo");
    expect(result).toContainEqual(entry(1));
  });

  it("no modifica la lista recibida", () => {
    const list = Object.freeze([entry(1), entry(2)]);
    expect(() => addEntry(list, entry(2, { text: "x" }))).not.toThrow();
    expect(list).toEqual([entry(1), entry(2)]);
  });
});

describe("removeEntry", () => {
  it("CA-9: quita la indicada por su questionKey", () => {
    const list = [entry(1), entry(2), entry(3)];
    expect(removeEntry(list, " PREGUNTA  2")).toEqual([entry(1), entry(3)]);
  });

  it("CA-9: con una que no está, la lista queda igual", () => {
    const list = [entry(1), entry(2)];
    expect(removeEntry(list, "Otra")).toEqual(list);
  });

  it("no modifica la lista recibida", () => {
    const list = Object.freeze([entry(1), entry(2)]);
    expect(() => removeEntry(list, "Pregunta 1")).not.toThrow();
    expect(list).toEqual([entry(1), entry(2)]);
  });
});
