import { describe, expect, test } from "vitest";

import { citedIds } from "./cited-ids";

const ids = new Set([1, 2, 3, 4]);
const sorted = (set: Set<number>) => [...set].sort((a, b) => a - b);

describe("citedIds", () => {
  test("CA-7: junta las fuentes citadas en el texto", () => {
    expect(sorted(citedIds("[1] y [2][3]", ids))).toEqual([1, 2, 3]);
  });

  test("CA-7: una cita con varios números cuenta todos", () => {
    expect(sorted(citedIds("[1, 2]", ids))).toEqual([1, 2]);
  });

  test("CA-7: no cuenta una cita en código en línea", () => {
    expect(citedIds("`[4]`", ids).size).toBe(0);
  });

  test("CA-7: no cuenta una cita en un bloque cercado", () => {
    expect(citedIds("```\n[4]\n```", ids).size).toBe(0);
  });

  test("CA-7: no cuenta una cita en un bloque indentado", () => {
    expect(citedIds("Texto\n\n    [4]\n", ids).size).toBe(0);
  });

  test("CA-7: no cuenta una cita que es un link", () => {
    expect(citedIds("[4](https://x)", ids).size).toBe(0);
  });

  test("CA-7: no cuenta una cita dentro del texto de un link", () => {
    expect(citedIds("[ver [1]](https://example.com)", ids).size).toBe(0);
  });

  test("CA-7: no cuenta una fuente que no existe", () => {
    expect(citedIds("[9]", ids).size).toBe(0);
  });
});
