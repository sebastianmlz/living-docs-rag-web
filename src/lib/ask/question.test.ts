import { describe, expect, test } from "vitest";

import {
  canSubmit,
  MAX_QUESTION,
  MIN_QUESTION,
  normalizeQuestion,
} from "./question";

describe("question", () => {
  test("CA-1: los límites son 3 y 1000", () => {
    expect(MIN_QUESTION).toBe(3);
    expect(MAX_QUESTION).toBe(1000);
  });

  test("CA-1: canSubmit es false con menos de 3 caracteres sin contar espacios", () => {
    expect(canSubmit("")).toBe(false);
    expect(canSubmit("ab")).toBe(false);
    expect(canSubmit("  ab  ")).toBe(false);
    expect(canSubmit("   ")).toBe(false);
  });

  test("CA-1: canSubmit es true con 3 a 1000 caracteres", () => {
    expect(canSubmit("abc")).toBe(true);
    expect(canSubmit(" abc ")).toBe(true);
    expect(canSubmit("a".repeat(1000))).toBe(true);
  });

  test("CA-1: canSubmit es false con más de 1000 caracteres", () => {
    expect(canSubmit("a".repeat(1001))).toBe(false);
  });

  test("CA-3: normalizeQuestion quita los espacios del inicio y del final", () => {
    expect(normalizeQuestion("  ¿Qué es Depends?  ")).toBe("¿Qué es Depends?");
    expect(normalizeQuestion("a\nb")).toBe("a\nb");
  });
});
