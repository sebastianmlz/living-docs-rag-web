import { describe, expect, test } from "vitest";

import { pickLocale } from "./negotiate";

describe("pickLocale", () => {
  const cases: {
    cookie: string | undefined;
    acceptLanguage: string | null;
    expected: "es" | "en";
  }[] = [
    { cookie: undefined, acceptLanguage: "es-ES,es;q=0.9,en;q=0.8", expected: "es" },
    { cookie: undefined, acceptLanguage: "en-US,en;q=0.9,es;q=0.8", expected: "en" },
    { cookie: undefined, acceptLanguage: "pt-BR,pt;q=0.9,es;q=0.8", expected: "en" },
    { cookie: undefined, acceptLanguage: "en;q=0.5,es-AR;q=0.9", expected: "es" },
    { cookie: undefined, acceptLanguage: null, expected: "en" },
    { cookie: undefined, acceptLanguage: "", expected: "en" },
    { cookie: undefined, acceptLanguage: ";;,", expected: "en" },
    { cookie: "en", acceptLanguage: "es-ES", expected: "en" },
    { cookie: "es", acceptLanguage: "en-US", expected: "es" },
    { cookie: "fr", acceptLanguage: "es-ES", expected: "es" },
  ];

  for (const { cookie, acceptLanguage, expected } of cases) {
    test(`CA-1/CA-2/CA-3: cookie=${JSON.stringify(cookie)} accept-language=${JSON.stringify(acceptLanguage)} da ${expected}`, () => {
      expect(pickLocale({ cookie, acceptLanguage })).toBe(expected);
    });
  }

  test("CA-1: la subetiqueta principal no distingue mayúsculas", () => {
    expect(pickLocale({ cookie: undefined, acceptLanguage: "ES-es" })).toBe("es");
  });

  test("CA-2: descarta las entradas con q=0 y el comodín", () => {
    expect(
      pickLocale({ cookie: undefined, acceptLanguage: "es;q=0,*;q=0.5,en;q=0.1" }),
    ).toBe("en");
    expect(pickLocale({ cookie: undefined, acceptLanguage: "*,es;q=0.2" })).toBe("es");
  });

  test("CA-2: una q que no es un número entre 0 y 1 cuenta como 0", () => {
    expect(pickLocale({ cookie: undefined, acceptLanguage: "es;q=abc,en" })).toBe("en");
    expect(pickLocale({ cookie: undefined, acceptLanguage: "es;q=5,en" })).toBe("en");
  });

  test("CA-1: a igual q manda el orden original", () => {
    expect(pickLocale({ cookie: undefined, acceptLanguage: "es,en" })).toBe("es");
    expect(pickLocale({ cookie: undefined, acceptLanguage: "en,es" })).toBe("en");
  });
});
