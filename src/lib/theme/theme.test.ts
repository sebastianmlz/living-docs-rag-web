import { describe, expect, test } from "vitest";

import { nextTheme, resolveTheme } from "./theme";

describe("resolveTheme", () => {
  test("CA-7: sin tema guardado y con el sistema en oscuro, resuelve oscuro", () => {
    expect(resolveTheme(null, true)).toBe("dark");
  });

  test("CA-7: sin tema guardado y con el sistema en claro, resuelve claro", () => {
    expect(resolveTheme(null, false)).toBe("light");
  });

  test("CA-9: un tema guardado válido gana sobre el sistema", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  test("CA-9: un valor guardado inválido se ignora y manda el sistema", () => {
    expect(resolveTheme("blue", true)).toBe("dark");
    expect(resolveTheme("blue", false)).toBe("light");
    expect(resolveTheme("", false)).toBe("light");
  });
});

describe("nextTheme", () => {
  test("CA-8: alterna entre claro y oscuro", () => {
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme("dark")).toBe("light");
  });
});
