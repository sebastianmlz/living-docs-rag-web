import { describe, expect, it } from "vitest";

import { NO_ANSWER } from "./no-answer";
import { savedAnswerProblem } from "./saved-answer-check";

const sources = [
  {
    id: 1,
    section: "Query Parameters > Optional parameters",
    url: "https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters",
    path: "tutorial/query-params.md",
  },
  {
    id: 2,
    section: "Query Parameters > Defaults",
    url: "https://fastapi.tiangolo.com/tutorial/query-params/#defaults",
    path: "tutorial/query-params.md",
  },
];

function check(text: string, llmCalled = true) {
  return savedAnswerProblem({
    text,
    sources,
    done: { retrieval_ms: 712, llm_called: llmCalled },
  });
}

describe("savedAnswerProblem", () => {
  it.each([
    ["una cita", "Usa `None` como valor por defecto [1]."],
    ["solo la segunda fuente", "Usa un valor por defecto [2]."],
    ["un grupo", "Usa `None` como valor por defecto [1, 2]."],
    [
      "una cita fuera de un bloque de código",
      "Así [1]:\n\n```python\nitems[9]\n```",
    ],
  ])("CA-11: sirve una respuesta con %s", (_label, text) => {
    expect(check(text)).toBeNull();
  });

  it.each([
    ["la frase exacta", NO_ANSWER],
    ["la frase con énfasis y comillas", `**"${NO_ANSWER}"**`],
  ])("CA-11: %s es un no encontrado", (_label, text) => {
    expect(check(text)).toBe("not_found");
  });

  it("CA-11: con llm_called false es un no encontrado, aunque cite", () => {
    expect(check("Usa `None` como valor por defecto [1].", false)).toBe(
      "not_found",
    );
  });

  it.each([
    ["sin citas", "Usa `None` como valor por defecto."],
    ["con un número que no es de una fuente", "Usa `None` [9]."],
    ["con un grupo que incluye un número que no existe", "Usa `None` [1, 9]."],
    ["con la cita solo en código en línea", "Escribe `items[1]` o `[1]`."],
    [
      "con la cita solo en un bloque de código",
      "Así:\n\n```python\nitems[1]\n# [1]\n```",
    ],
    [
      "con la cita solo en el texto de un link",
      "Mira [la guía [1]](https://fastapi.tiangolo.com/).",
    ],
    [
      "con un link cuyo texto es el número",
      "Mira [1](https://fastapi.tiangolo.com/).",
    ],
  ])("CA-11: no sirve una respuesta %s", (_label, text) => {
    expect(check(text)).toBe("no_citations");
  });
});
