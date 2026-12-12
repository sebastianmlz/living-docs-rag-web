import { describe, expect, test } from "vitest";

import { fill } from "./format";

describe("fill", () => {
  test("CA-8: reemplaza una clave", () => {
    expect(fill("Respuesta completa en {seconds} s", { seconds: 4 })).toBe(
      "Respuesta completa en 4 s",
    );
  });

  test("CA-8: reemplaza dos claves", () => {
    expect(fill("{a} y {b}", { a: "uno", b: 2 })).toBe("uno y 2");
  });

  test("CA-8: deja la clave tal cual si falta en vars", () => {
    expect(fill("{a} y {b}", { a: "uno" })).toBe("uno y {b}");
  });
});
