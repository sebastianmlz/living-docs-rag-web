import { describe, expect, test } from "vitest";

import { isShareHash, shareUrl, sharedQuestion } from "./share-link";

const ORIGIN = "https://living-docs.example";

describe("shareUrl", () => {
  test("CA-4: arma <origin>/#q=<pregunta> codificada", () => {
    expect(shareUrl(ORIGIN, "¿Qué es esto?")).toBe(
      `${ORIGIN}/#q=${encodeURIComponent("¿Qué es esto?")}`,
    );
  });

  test("CA-4: no deja ( ) ' ! * sin codificar", () => {
    const url = shareUrl(ORIGIN, "f(x)! 'a' *b*");
    const fragment = url.slice(`${ORIGIN}/#q=`.length);
    expect(fragment).not.toMatch(/[()'!*]/);
    expect(sharedQuestion(`#q=${fragment}`)).toBe("f(x)! 'a' *b*");
  });

  test("CA-4: ida y vuelta con caracteres difíciles", () => {
    const question = "¿Qué hace Depends(x)?\n100% & #1 + 'a'";
    const url = shareUrl(ORIGIN, question);
    expect(url.startsWith(`${ORIGIN}/#q=`)).toBe(true);
    const hash = url.slice(url.indexOf("#"));
    expect(sharedQuestion(hash)).toBe(question);
  });
});

describe("isShareHash", () => {
  test("CA-7: es link si empieza con #q=, aunque esté vacío o dañado", () => {
    expect(isShareHash("#q=hola")).toBe(true);
    expect(isShareHash("#q=")).toBe(true);
    expect(isShareHash("#q=%")).toBe(true);
  });

  test("CA-7: otros fragmentos no son link", () => {
    expect(isShareHash("")).toBe(false);
    expect(isShareHash("#q")).toBe(false);
    expect(isShareHash("#user-content-fn-1")).toBe(false);
  });
});

describe("sharedQuestion", () => {
  test("CA-7: da null con vacío, dañado, corto o largo", () => {
    expect(sharedQuestion("#q=")).toBeNull();
    expect(sharedQuestion("#q=%E0%A4%A")).toBeNull();
    expect(sharedQuestion("#q=ab")).toBeNull();
    expect(sharedQuestion(`#q=${"a".repeat(1001)}`)).toBeNull();
  });

  test("CA-7: da null si el fragmento no es un link", () => {
    expect(sharedQuestion("")).toBeNull();
    expect(sharedQuestion("#user-content-fn-1")).toBeNull();
  });

  test("CA-7: acepta 3 y 1000 caracteres", () => {
    expect(sharedQuestion("#q=abc")).toBe("abc");
    const long = "a".repeat(1000);
    expect(sharedQuestion(`#q=${long}`)).toBe(long);
  });

  test("CA-6: normaliza la pregunta (recorta los bordes)", () => {
    expect(sharedQuestion("#q=%20%20hola%20mundo%0A")).toBe("hola mundo");
  });

  test("CA-6: un + es un +, no un espacio", () => {
    expect(sharedQuestion("#q=a+b+c")).toBe("a+b+c");
  });

  test("CA-7: una pregunta de solo espacios no cumple el mínimo", () => {
    expect(sharedQuestion("#q=%20%20%20%20%20")).toBeNull();
  });
});
