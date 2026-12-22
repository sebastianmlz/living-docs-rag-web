import { describe, expect, test } from "vitest";

import {
  plainSection,
  safeUrl,
  splitCitations,
  splitSection,
} from "./citations";

describe("plainSection", () => {
  test("quita las comillas de código del título y de la ruta", () => {
    expect(
      plainSection("Stream Data > A Custom `PNGStreamingResponse` > `APIRouter`", "x.md"),
    ).toEqual({ title: "APIRouter", trail: "Stream Data › A Custom PNGStreamingResponse" });
  });

  test("deja una comilla suelta y usa la ruta del archivo si no hay sección", () => {
    expect(plainSection("Don`t", "x.md").title).toBe("Don`t");
    expect(plainSection("", "x.md").title).toBe("x.md");
  });
});

describe("splitSection", () => {
  test("CA-1: dos tramos dan título y ruta", () => {
    expect(
      splitSection("Query Parameters > Optional parameters", "x.md"),
    ).toEqual({ title: "Optional parameters", trail: "Query Parameters" });
  });

  test("CA-1: varios tramos se unen con ›", () => {
    expect(splitSection("A > B > C", "x.md")).toEqual({
      title: "C",
      trail: "A › B",
    });
  });

  test("CA-1: un solo tramo no tiene ruta", () => {
    expect(splitSection("Features", "x.md")).toEqual({
      title: "Features",
      trail: "",
    });
  });

  test("CA-1: un > dentro de un título no separa", () => {
    expect(splitSection("Tutorial > Response -> Model", "x.md")).toEqual({
      title: "Response -> Model",
      trail: "Tutorial",
    });
    expect(splitSection("a>b", "x.md")).toEqual({ title: "a>b", trail: "" });
  });

  test("CA-1: recorta espacios de cada tramo y descarta los vacíos", () => {
    expect(splitSection("  A  >  B  ", "x.md")).toEqual({
      title: "B",
      trail: "A",
    });
    expect(splitSection("A >  > B", "x.md")).toEqual({
      title: "B",
      trail: "A",
    });
  });

  test("CA-1: una sección vacía da el fallback", () => {
    expect(splitSection("", "tutorial/x.md")).toEqual({
      title: "tutorial/x.md",
      trail: "",
    });
  });
});

describe("safeUrl", () => {
  test("CA-1: http y https pasan", () => {
    expect(safeUrl("https://fastapi.tiangolo.com/features/")).toBe(
      "https://fastapi.tiangolo.com/features/",
    );
    expect(safeUrl("http://example.com/a")).toBe("http://example.com/a");
  });

  test("CA-1: otros protocolos y texto inválido dan null", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,<b>x</b>")).toBeNull();
    expect(safeUrl("")).toBeNull();
    expect(safeUrl("no es url")).toBeNull();
  });
});

describe("splitCitations", () => {
  const ids = new Set([1, 2]);

  test("CA-4: [1][2] da dos citas y deja [7] como texto", () => {
    expect(splitCitations("a [1][2] b [7]", ids)).toEqual([
      { type: "text", value: "a " },
      { type: "cite", id: 1 },
      { type: "cite", id: 2 },
      { type: "text", value: " b [7]" },
    ]);
  });

  test("CA-4: [1, 2] da dos citas", () => {
    expect(splitCitations("[1, 2].", ids)).toEqual([
      { type: "cite", id: 1 },
      { type: "cite", id: 2 },
      { type: "text", value: "." },
    ]);
  });

  test("CA-4: [1,2] sin espacio también da dos citas", () => {
    expect(splitCitations("[1,2]", ids)).toEqual([
      { type: "cite", id: 1 },
      { type: "cite", id: 2 },
    ]);
  });

  test("CA-4: un rango o un grupo con un número desconocido queda como texto", () => {
    expect(splitCitations("[1-3]", ids)).toEqual([
      { type: "text", value: "[1-3]" },
    ]);
    expect(splitCitations("[1, 7]", ids)).toEqual([
      { type: "text", value: "[1, 7]" },
    ]);
  });

  test("CA-4: un texto sin citas es una sola parte", () => {
    expect(splitCitations("sin citas aquí", ids)).toEqual([
      { type: "text", value: "sin citas aquí" },
    ]);
  });

  test("CA-4: con ids vacío todo es texto", () => {
    expect(splitCitations("a [1] b", new Set())).toEqual([
      { type: "text", value: "a [1] b" },
    ]);
  });

  test("CA-4: nunca hay partes de texto vacías", () => {
    const parts = splitCitations("[1][2]", ids);
    expect(parts).toEqual([
      { type: "cite", id: 1 },
      { type: "cite", id: 2 },
    ]);
  });
});
