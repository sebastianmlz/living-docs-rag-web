import { describe, expect, it } from "vitest";

import { isCitationMarked, isSourceMarked, sameTarget, type MarkTarget } from "./marking";

const cite = (id: number, occurrence: number): MarkTarget => ({ kind: "citation", id, occurrence });
const source = (id: number): MarkTarget => ({ kind: "source", id });

describe("sameTarget", () => {
  it("CA-5: distingue las apariciones de una misma fuente", () => {
    expect(sameTarget(cite(1, 0), cite(1, 0))).toBe(true);
    expect(sameTarget(cite(1, 0), cite(1, 3))).toBe(false);
  });

  it("CA-5: distingue cita de fuente y fuentes distintas", () => {
    expect(sameTarget(cite(1, 0), source(1))).toBe(false);
    expect(sameTarget(source(1), source(1))).toBe(true);
    expect(sameTarget(source(1), source(2))).toBe(false);
    expect(sameTarget(cite(1, 0), cite(2, 0))).toBe(false);
  });
});

describe("isCitationMarked", () => {
  it("CA-5: señalar una aparición marca solo esa y no otra de la misma fuente", () => {
    expect(isCitationMarked(cite(1, 0), 1, 0)).toBe(true);
    expect(isCitationMarked(cite(1, 0), 1, 3)).toBe(false);
  });

  it("CA-5: señalar la fuente marca todas sus citas", () => {
    expect(isCitationMarked(source(1), 1, 0)).toBe(true);
    expect(isCitationMarked(source(1), 1, 3)).toBe(true);
    expect(isCitationMarked(source(1), 2, 1)).toBe(false);
  });

  it("CA-5: sin objetivo no se marca nada", () => {
    expect(isCitationMarked(null, 1, 0)).toBe(false);
  });
});

describe("isSourceMarked", () => {
  it("CA-5: vale con una cita o con la fuente del mismo id", () => {
    expect(isSourceMarked(cite(1, 3), null, 1)).toBe(true);
    expect(isSourceMarked(source(1), null, 1)).toBe(true);
    expect(isSourceMarked(cite(2, 0), null, 1)).toBe(false);
  });

  it("CA-6: vale con la fuente marcada por un clic", () => {
    expect(isSourceMarked(null, 1, 1)).toBe(true);
    expect(isSourceMarked(null, 2, 1)).toBe(false);
  });

  it("CA-5: sin objetivo ni marca no se marca nada", () => {
    expect(isSourceMarked(null, null, 1)).toBe(false);
  });
});
