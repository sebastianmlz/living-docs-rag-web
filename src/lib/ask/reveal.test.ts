import { describe, expect, test } from "vitest";

import { nextShown } from "./reveal";

const words = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`).join(" ");

describe("nextShown", () => {
  test("CA-8: avanza una palabra por paso con pocas palabras", () => {
    expect(nextShown("hola mundo", 0)).toBe(4);
    expect(nextShown("hola mundo", 4)).toBe(10);
  });

  test("CA-8: si ya se mostró todo, devuelve el largo del texto", () => {
    expect(nextShown("hola mundo", 10)).toBe(10);
    expect(nextShown("hola", 99)).toBe(4);
    expect(nextShown("", 0)).toBe(0);
  });

  test("CA-8: cada palabra incluye los espacios que tiene antes", () => {
    expect(nextShown("a  b", 1)).toBe(4);
  });

  test("CA-8: con 30 palabras pendientes avanza 3", () => {
    const text = words(30);
    expect(nextShown(text, 0)).toBe(words(3).length);
  });

  test("CA-8: con 100 palabras pendientes avanza 10", () => {
    const text = words(100);
    expect(nextShown(text, 0)).toBe(words(10).length);
  });

  test("CA-8: con 11 palabras pendientes avanza 2", () => {
    expect(nextShown(words(11), 0)).toBe(words(2).length);
  });

  test("CA-8: si lo pendiente son solo espacios, muestra todo", () => {
    expect(nextShown("hola   ", 4)).toBe(7);
  });
});
