import { describe, expect, test } from "vitest";

import { codeText, languageOf } from "./code";

type HastNode =
  | { type: "text"; value: string }
  | { type: "element"; tagName: string; properties: Record<string, never>; children: HastNode[] };

function el(tagName: string, children: HastNode[]): HastNode {
  return { type: "element", tagName, properties: {}, children };
}

describe("languageOf", () => {
  test("CA-7: saca el lenguaje de la clase language-*", () => {
    expect(languageOf("language-python")).toBe("python");
    expect(languageOf("language-json")).toBe("json");
  });

  test("CA-7: sin clase da text", () => {
    expect(languageOf(undefined)).toBe("text");
  });
});

describe("codeText", () => {
  test("CA-7: concatena el texto de los hijos", () => {
    const node = el("code", [
      { type: "text", value: "from fastapi " },
      el("span", [{ type: "text", value: "import FastAPI" }]),
    ]);
    expect(codeText(node)).toBe("from fastapi import FastAPI");
  });

  test("CA-7: quita solo un salto de línea final", () => {
    expect(codeText(el("code", [{ type: "text", value: "a\nb\n" }]))).toBe("a\nb");
    expect(codeText(el("code", [{ type: "text", value: "a\n\n" }]))).toBe("a\n");
  });
});
