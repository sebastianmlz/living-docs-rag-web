import { describe, expect, test } from "vitest";

import { NO_ANSWER, couldBeNoAnswer, isNoAnswer, isNotFound } from "./no-answer";

const WITHOUT_DOT = NO_ANSWER.slice(0, -1);

// Variantes que isNoAnswer acepta.
const accepted: Record<string, string> = {
  "la frase": NO_ANSWER,
  "entre comillas rectas": `"${NO_ANSWER}"`,
  "entre comillas tipográficas": `“${NO_ANSWER}”`,
  "en negrita": `**${NO_ANSWER}**`,
  "con espacios y salto de línea": `  ${NO_ANSWER}\n`,
  "con el punto después de la comilla": `"${NO_ANSWER}".`,
  "en negrita y entre comillas": `**"${NO_ANSWER}"**`,
  "sin el punto final": WITHOUT_DOT,
  "en cursiva con guion bajo": `_${NO_ANSWER}_`,
  "en negrita con guion bajo": `__${NO_ANSWER}__`,
  "entre backticks": `\`${NO_ANSWER}\``,
};

describe("NO_ANSWER", () => {
  test("CA-1: es la frase fija del backend", () => {
    expect(NO_ANSWER).toBe(
      "No encontré esto en la documentación de FastAPI que tengo indexada. Prueba reformulando la pregunta o con términos más específicos.",
    );
  });
});

describe("isNotFound", () => {
  test.each(["Una respuesta normal [1].", "", "   ", NO_ANSWER])(
    "CA-1: sin llamar al modelo %j es no encontrado",
    (text) => {
      expect(isNotFound(false, text)).toBe(true);
    },
  );

  test.each(Object.entries(accepted))(
    "CA-1: llamando al modelo, la frase %s es no encontrado",
    (_n, text) => {
      expect(isNotFound(true, text)).toBe(true);
    },
  );

  test.each([
    "Una respuesta normal [1].",
    `${NO_ANSWER} Sin embargo, Depends [1] sirve.`,
    "No encontré",
    "",
  ])("CA-1: llamando al modelo, %j no es no encontrado", (text) => {
    expect(isNotFound(true, text)).toBe(false);
  });
});

describe("isNoAnswer y couldBeNoAnswer", () => {
  test.each(Object.entries(accepted))("CA-2: acepta la frase %s", (_n, text) => {
    expect(isNoAnswer(text)).toBe(true);
    expect(couldBeNoAnswer(text)).toBe(true);
  });

  test.each([
    "",
    "No",
    "No.",
    "**No enc",
    '"No encontré esto',
    "   ",
    "**",
    '"',
  ])("CA-3: %j no es la frase pero se retiene", (text) => {
    expect(isNoAnswer(text)).toBe(false);
    expect(couldBeNoAnswer(text)).toBe(true);
  });

  test.each([
    "No,",
    "Para declararlo",
    "No. FastAPI",
    `${NO_ANSWER} Sin embargo, Depends [1] sirve.`,
    "I couldn't find this in the FastAPI docs.",
  ])("CA-3: %j se aparta de la frase", (text) => {
    expect(isNoAnswer(text)).toBe(false);
    expect(couldBeNoAnswer(text)).toBe(false);
  });

  test.each([
    `_${NO_ANSWER}_ Sin embargo, Depends [1] sirve.`,
    `__${NO_ANSWER}__ Sin embargo, Depends [1] sirve.`,
    `\`${NO_ANSWER}\` Sin embargo, Depends [1] sirve.`,
  ])("CA-3: %j con énfasis y una respuesta se aparta de la frase", (text) => {
    expect(isNoAnswer(text)).toBe(false);
    expect(couldBeNoAnswer(text)).toBe(false);
  });

  test("CA-2: distingue mayúsculas", () => {
    expect(isNoAnswer(NO_ANSWER.toUpperCase())).toBe(false);
    expect(couldBeNoAnswer("no encontré")).toBe(false);
  });

  test("CA-3: todo prefijo de una variante aceptada queda retenido", () => {
    for (const [name, variant] of Object.entries(accepted)) {
      expect(isNoAnswer(variant), name).toBe(true);
      for (let i = 0; i <= variant.length; i++) {
        const prefix = variant.slice(0, i);
        expect(couldBeNoAnswer(prefix), `${name}: ${JSON.stringify(prefix)}`).toBe(
          true,
        );
      }
    }
  });
});
