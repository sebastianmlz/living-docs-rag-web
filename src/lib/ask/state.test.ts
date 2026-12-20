import { describe, expect, test } from "vitest";

import type { AskSource } from "./events";
import { NO_ANSWER } from "./no-answer";
import {
  askReducer,
  completedSeconds,
  initialAskState,
  isBusy,
  shownSources,
  visibleText,
} from "./state";

type State = Parameters<typeof askReducer>[0];

const GENERIC = { kind: "generic", retryAt: null } as const;

const initial: State = {
  phase: "idle",
  id: 0,
  question: "",
  text: "",
  sources: null,
  doneReceived: false,
  startedAt: 0,
  finishedAt: null,
  notFound: false,
  error: null,
  retrievalMs: null,
  savedAt: null,
};

const sources: AskSource[] = [
  {
    id: 1,
    section: "Query Parameters > Optional parameters",
    url: "https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters",
    path: "tutorial/query-params.md",
  },
  {
    id: 2,
    section: "Features",
    url: "https://fastapi.tiangolo.com/features/",
    path: "features.md",
  },
];

const searching = askReducer(initial, {
  type: "submit",
  question: "¿Qué es Depends?",
  now: 1000,
});

describe("askReducer", () => {
  test("CA-5: submit lleva a searching y guarda la pregunta", () => {
    expect(searching).toEqual({
      phase: "searching",
      id: 1,
      question: "¿Qué es Depends?",
      text: "",
      sources: null,
      doneReceived: false,
      startedAt: 1000,
      finishedAt: null,
      notFound: false,
      error: null,
      retrievalMs: null,
      savedAt: null,
    });
  });

  test("CA-5: sources lleva de searching a generating", () => {
    const s = askReducer(searching, { type: "sources", sources });
    expect(s.phase).toBe("generating");
  });

  test("CA-1: sources en searching guarda la lista y pasa a generating", () => {
    const s = askReducer(searching, { type: "sources", sources });
    expect(s.phase).toBe("generating");
    expect(s.sources).toEqual(sources);
  });

  test("CA-1: sources fuera de searching no guarda nada", () => {
    const w = askReducer(searching, { type: "delta", text: "x" });
    expect(askReducer(w, { type: "sources", sources }).sources).toBeNull();
  });

  test("CA-1: el estado inicial tiene sources en null", () => {
    expect(initialAskState.sources).toBeNull();
  });

  test("CA-8: fail conserva las fuentes", () => {
    const g = askReducer(searching, { type: "sources", sources });
    const w = askReducer(g, { type: "delta", text: "parcial" });
    const f = askReducer(w, { type: "fail", now: 3000, error: GENERIC });
    expect(f.phase).toBe("failed");
    expect(f.sources).toEqual(sources);
  });

  test("CA-8: delta, done y revealed no tocan las fuentes", () => {
    const g = askReducer(searching, { type: "sources", sources });
    const w = askReducer(g, { type: "delta", text: "x" });
    const d = askReducer(w, { type: "done", llmCalled: true, retrievalMs: 712 });
    const c = askReducer(d, { type: "revealed", now: 5000 });
    expect(w.sources).toEqual(sources);
    expect(d.sources).toEqual(sources);
    expect(c.sources).toEqual(sources);
  });

  test("CA-8: submit borra las fuentes anteriores", () => {
    const g = askReducer(searching, { type: "sources", sources });
    const s = askReducer(g, { type: "submit", question: "otra", now: 2000 });
    expect(s.sources).toBeNull();
  });

  test("CA-5: el primer delta lleva a writing y agrega el texto", () => {
    const g = askReducer(searching, { type: "sources", sources });
    const w = askReducer(g, { type: "delta", text: "Hola " });
    expect(w.phase).toBe("writing");
    expect(w.text).toBe("Hola ");
    expect(askReducer(w, { type: "delta", text: "mundo" }).text).toBe(
      "Hola mundo",
    );
  });

  test("CA-5: un delta sin sources previo también pasa a writing", () => {
    const w = askReducer(searching, { type: "delta", text: "x" });
    expect(w.phase).toBe("writing");
  });

  test("CA-5: sources fuera de searching no cambia nada", () => {
    const w = askReducer(searching, { type: "delta", text: "x" });
    expect(askReducer(w, { type: "sources", sources })).toBe(w);
    expect(askReducer(initial, { type: "sources", sources })).toBe(initial);
  });

  test("CA-8: done solo marca doneReceived y no cambia la fase", () => {
    const w = askReducer(searching, { type: "delta", text: "x" });
    const d = askReducer(w, { type: "done", llmCalled: true, retrievalMs: 712 });
    expect(d.doneReceived).toBe(true);
    expect(d.phase).toBe("writing");
  });

  test("CA-8: revealed sin done no completa", () => {
    const w = askReducer(searching, { type: "delta", text: "x" });
    const r = askReducer(w, { type: "revealed", now: 5000 });
    expect(r.phase).toBe("writing");
    expect(r.finishedAt).toBeNull();
  });

  test("CA-8: done y revealed completan con finishedAt", () => {
    const w = askReducer(searching, { type: "delta", text: "x" });
    const d = askReducer(w, { type: "done", llmCalled: true, retrievalMs: 712 });
    const c = askReducer(d, { type: "revealed", now: 5000 });
    expect(c.phase).toBe("complete");
    expect(c.finishedAt).toBe(5000);
  });

  test("CA-8: revealed en idle o ya completa no cambia nada", () => {
    expect(askReducer(initial, { type: "revealed", now: 1 })).toEqual(initial);
    const c = askReducer(
      askReducer(askReducer(searching, { type: "delta", text: "x" }), {
        type: "done",
        llmCalled: true, retrievalMs: 712,
      }),
      { type: "revealed", now: 5000 },
    );
    expect(askReducer(c, { type: "revealed", now: 9000 })).toEqual(c);
  });

  test("CA-10: fail conserva el texto y pasa a failed", () => {
    const w = askReducer(searching, { type: "delta", text: "Texto parcial" });
    const f = askReducer(w, { type: "fail", now: 3000, error: GENERIC });
    expect(f.phase).toBe("failed");
    expect(f.text).toBe("Texto parcial");
    expect(f.finishedAt).toBe(3000);
  });

  test("CA-10: fail fuera de una pregunta en curso no cambia nada", () => {
    expect(askReducer(initial, { type: "fail", now: 1, error: GENERIC })).toEqual(initial);
  });

  test("CA-9: submit después de complete limpia todo y suma el id", () => {
    const c = askReducer(
      askReducer(askReducer(searching, { type: "delta", text: "viejo" }), {
        type: "done",
        llmCalled: true, retrievalMs: 712,
      }),
      { type: "revealed", now: 5000 },
    );
    const s = askReducer(c, { type: "submit", question: "otra", now: 7000 });
    expect(s).toEqual({
      phase: "searching",
      id: 2,
      question: "otra",
      text: "",
      sources: null,
      doneReceived: false,
      startedAt: 7000,
      finishedAt: null,
      notFound: false,
      error: null,
      retrievalMs: null,
      savedAt: null,
    });
  });

  test("CA-8: isBusy es true solo en searching, generating y writing", () => {
    const g = askReducer(searching, { type: "sources", sources });
    const w = askReducer(g, { type: "delta", text: "x" });
    const c = askReducer(askReducer(w, { type: "done", llmCalled: true, retrievalMs: 712 }), {
      type: "revealed",
      now: 2000,
    });
    const f = askReducer(w, { type: "fail", now: 2000, error: GENERIC });
    expect(isBusy(initial)).toBe(false);
    expect(isBusy(searching)).toBe(true);
    expect(isBusy(g)).toBe(true);
    expect(isBusy(w)).toBe(true);
    expect(isBusy(c)).toBe(false);
    expect(isBusy(f)).toBe(false);
  });

  test("CA-8: completedSeconds redondea y vale al menos 1", () => {
    const base = { ...searching, finishedAt: 1000 + 4400 };
    expect(completedSeconds(base)).toBe(4);
    expect(completedSeconds({ ...base, finishedAt: 1000 + 4600 })).toBe(5);
    expect(completedSeconds({ ...base, finishedAt: 1000 + 100 })).toBe(1);
  });
});

describe("not_found", () => {
  const withText = (text: string) =>
    askReducer(searching, { type: "delta", text });

  test("CA-1: done con llmCalled false y un texto que no es la frase pasa a not_found", () => {
    const d = askReducer(withText("FastAPI usa Depends."), {
      type: "done",
      llmCalled: false, retrievalMs: 712,
    });
    expect(d.notFound).toBe(true);
    const r = askReducer(d, { type: "revealed", now: 5000 });
    expect(r.phase).toBe("not_found");
    expect(r.finishedAt).toBe(5000);
  });

  test("CA-2: done con llmCalled true y el texto igual a la frase pasa a not_found", () => {
    const d = askReducer(withText(`"${NO_ANSWER}"`), {
      type: "done",
      llmCalled: true, retrievalMs: 712,
    });
    const r = askReducer(d, { type: "revealed", now: 5000 });
    expect(r.phase).toBe("not_found");
  });

  test("CA-3: done con otro texto pasa a complete", () => {
    const d = askReducer(withText(`${NO_ANSWER} Sin embargo, Depends sirve.`), {
      type: "done",
      llmCalled: true, retrievalMs: 712,
    });
    expect(d.notFound).toBe(false);
    expect(askReducer(d, { type: "revealed", now: 5000 }).phase).toBe(
      "complete",
    );
  });

  test("CA-1: isBusy es false en not_found", () => {
    const d = askReducer(withText(NO_ANSWER), {
      type: "done",
      llmCalled: false, retrievalMs: 712,
    });
    expect(isBusy(askReducer(d, { type: "revealed", now: 5000 }))).toBe(false);
  });

  test("CA-1: submit vuelve notFound a false", () => {
    const d = askReducer(withText(NO_ANSWER), {
      type: "done",
      llmCalled: false, retrievalMs: 712,
    });
    const r = askReducer(d, { type: "revealed", now: 5000 });
    expect(
      askReducer(r, { type: "submit", question: "otra", now: 9000 }).notFound,
    ).toBe(false);
  });
});

describe("visibleText", () => {
  test("CA-1: es vacío con notFound", () => {
    const d = askReducer(
      askReducer(searching, { type: "delta", text: NO_ANSWER }),
      { type: "done", llmCalled: false, retrievalMs: 712 },
    );
    expect(visibleText(d)).toBe("");
  });

  test("CA-3: retiene el comienzo de la frase mientras no hay done", () => {
    const w = askReducer(searching, { type: "delta", text: "No enc" });
    expect(visibleText(w)).toBe("");
  });

  test("CA-3: muestra el texto apenas se aparta de la frase", () => {
    const w = askReducer(searching, { type: "delta", text: "Para" });
    expect(visibleText(w)).toBe("Para");
  });

  test("CA-3: con done muestra el texto aunque empiece como la frase", () => {
    const d = askReducer(
      askReducer(searching, { type: "delta", text: "No enc" }),
      { type: "done", llmCalled: true, retrievalMs: 712 },
    );
    expect(visibleText(d)).toBe("No enc");
  });

  test("CA-3: en failed lo retenido no aparece", () => {
    const f = askReducer(
      askReducer(searching, { type: "delta", text: "No enc" }),
      { type: "fail", now: 3000, error: GENERIC },
    );
    expect(f.phase).toBe("failed");
    expect(visibleText(f)).toBe("");
  });
});

describe("error", () => {
  const writing = askReducer(searching, { type: "delta", text: "parcial" });

  test("CA-8: el estado inicial tiene error en null", () => {
    expect(initialAskState.error).toBeNull();
  });

  test("CA-4: fail guarda el error con su retryAt", () => {
    const error = { kind: "rate_limited", retryAt: 61_000 } as const;
    const f = askReducer(writing, { type: "fail", now: 3000, error });
    expect(f.phase).toBe("failed");
    expect(f.error).toEqual(error);
  });

  test("CA-9: submit vuelve error a null", () => {
    const f = askReducer(writing, {
      type: "fail",
      now: 3000,
      error: { kind: "unavailable", retryAt: null },
    });
    expect(
      askReducer(f, { type: "submit", question: "otra", now: 9000 }).error,
    ).toBeNull();
  });
});

describe("métrica", () => {
  const writing = askReducer(searching, { type: "delta", text: "x" });
  const done = askReducer(writing, { type: "done", llmCalled: true, retrievalMs: 712 });
  const complete = askReducer(done, { type: "revealed", now: 5000 });

  test("CA-7: el estado inicial tiene retrievalMs en null", () => {
    expect(initialAskState.retrievalMs).toBeNull();
  });

  test("CA-7: done guarda retrievalMs y revealed lo conserva", () => {
    expect(done.retrievalMs).toBe(712);
    expect(complete.retrievalMs).toBe(712);
  });

  test("CA-7: done sin LLM guarda retrievalMs y llega a not_found con él", () => {
    const d = askReducer(searching, { type: "done", llmCalled: false, retrievalMs: 1500 });
    const r = askReducer(d, { type: "revealed", now: 5000 });
    expect(r.phase).toBe("not_found");
    expect(r.retrievalMs).toBe(1500);
  });

  test("CA-7: submit vuelve retrievalMs a null", () => {
    const next = askReducer(complete, { type: "submit", question: "otra", now: 9000 });
    expect(next.retrievalMs).toBeNull();
  });

  test("CA-7: done fuera de una fase ocupada no cambia retrievalMs", () => {
    const late = { type: "done", llmCalled: true, retrievalMs: 9000 } as const;
    const failed = askReducer(writing, { type: "fail", now: 3000, error: GENERIC });
    expect(askReducer(initial, late).retrievalMs).toBeNull();
    expect(askReducer(failed, late).retrievalMs).toBeNull();
    expect(askReducer(complete, late).retrievalMs).toBe(712);
  });
});

describe("shownSources", () => {
  const generating = askReducer(searching, { type: "sources", sources });
  const writing = askReducer(generating, { type: "delta", text: "Usa Depends [1]." });
  const done = askReducer(writing, { type: "done", llmCalled: true, retrievalMs: 712 });
  const fail = (state: State) => askReducer(state, { type: "fail", now: 3000, error: GENERIC });

  test("CA-2: en complete devuelve las fuentes en el orden recibido", () => {
    const reversed = [...sources].reverse();
    const g = askReducer(searching, { type: "sources", sources: reversed });
    const w = askReducer(g, { type: "delta", text: "x" });
    const d = askReducer(w, { type: "done", llmCalled: true, retrievalMs: 712 });
    const c = askReducer(d, { type: "revealed", now: 5000 });
    expect(shownSources(c)).toEqual(reversed);
  });

  test("CA-2: en complete sin sources devuelve una lista vacía", () => {
    const w = askReducer(searching, { type: "delta", text: "x" });
    const d = askReducer(w, { type: "done", llmCalled: true, retrievalMs: 712 });
    expect(shownSources(askReducer(d, { type: "revealed", now: 5000 }))).toEqual([]);
  });

  test("CA-2: antes de terminar no devuelve ninguna, tampoco con done recibido", () => {
    expect(shownSources(initial)).toEqual([]);
    expect(shownSources(searching)).toEqual([]);
    expect(generating.phase).toBe("generating");
    expect(shownSources(generating)).toEqual([]);
    expect(writing.phase).toBe("writing");
    expect(shownSources(writing)).toEqual([]);
    expect(done.doneReceived).toBe(true);
    expect(shownSources(done)).toEqual([]);
  });

  test.each([
    ["con la frase del LLM", NO_ANSWER, true],
    ["sin llamar al LLM", "Otro texto del servidor.", false],
  ])("CA-6: en not_found %s devuelve una lista vacía y conserva las fuentes", (_name, text, llmCalled) => {
    const w = askReducer(generating, { type: "delta", text });
    const d = askReducer(w, { type: "done", llmCalled, retrievalMs: 712 });
    const notFound = askReducer(d, { type: "revealed", now: 5000 });
    expect(notFound.phase).toBe("not_found");
    expect(shownSources(notFound)).toEqual([]);
    // La cuenta de secciones del bloque sale de acá.
    expect(notFound.sources).toEqual(sources);
  });

  test("CA-5: una falla con texto en pantalla devuelve las fuentes", () => {
    expect(shownSources(fail(writing))).toEqual(sources);
  });

  test("CA-5: una falla con texto pero sin sources devuelve una lista vacía", () => {
    const w = askReducer(searching, { type: "delta", text: "parcial" });
    expect(shownSources(fail(w))).toEqual([]);
  });

  test("CA-5: una falla sin texto en pantalla no devuelve fuentes", () => {
    const retained = askReducer(generating, { type: "delta", text: "No enc" });
    expect(shownSources(fail(generating))).toEqual([]);
    expect(shownSources(fail(retained))).toEqual([]);
  });
});

describe("respuesta guardada", () => {
  const answer = {
    savedAt: "2026-12-17",
    sources,
    text: "Usa Depends [1].",
    done: { retrieval_ms: 712, llm_called: true, model: "m" },
  };
  const saved = { type: "saved", answer, now: 5000 } as const;
  const shown = askReducer(searching, saved);

  test("CA-7: el estado inicial tiene savedAt en null", () => {
    expect(initialAskState.savedAt).toBeNull();
  });

  test("CA-7: saved en searching pasa directo a complete con el texto y las fuentes", () => {
    expect(shown).toEqual({
      phase: "complete",
      id: 1,
      question: "¿Qué es Depends?",
      text: "Usa Depends [1].",
      sources,
      doneReceived: true,
      startedAt: 1000,
      finishedAt: 5000,
      notFound: false,
      error: null,
      retrievalMs: null,
      savedAt: "2026-12-17",
    });
    expect(visibleText(shown)).toBe("Usa Depends [1].");
    expect(shownSources(shown)).toEqual(sources);
    expect(isBusy(shown)).toBe(false);
  });

  test("CA-7: saved fuera de searching no cambia nada", () => {
    const generating = askReducer(searching, { type: "sources", sources });
    const writing = askReducer(generating, { type: "delta", text: "x" });
    const failed = askReducer(writing, { type: "fail", now: 3000, error: GENERIC });
    for (const state of [initial, generating, writing, failed, shown]) {
      expect(askReducer(state, saved)).toBe(state);
    }
  });

  test("CA-5: saved sin done da el mismo estado que con done", () => {
    // Lo que guarda el historial no trae `done`: `saved` solo pide texto, fuentes y fecha.
    const { text, sources: savedSources, savedAt } = answer;
    const fromHistory = askReducer(searching, {
      type: "saved",
      answer: { text, sources: savedSources, savedAt },
      now: 5000,
    });
    expect(fromHistory).toEqual(shown);
  });

  test("CA-7: submit limpia savedAt", () => {
    const next = askReducer(shown, { type: "submit", question: "otra", now: 9000 });
    expect(next.savedAt).toBeNull();
    expect(next.phase).toBe("searching");
  });
});

describe("stop", () => {
  const generating = askReducer(searching, { type: "sources", sources });
  const writing = askReducer(generating, { type: "delta", text: "Usa Depends [1] y más." });
  const stop = (text: string, now = 4000) => ({ type: "stop", text, now }) as const;
  const doneAction = { type: "done", llmCalled: true, retrievalMs: 712 } as const;

  test("CA-2: stop sin estar en curso devuelve el mismo objeto", () => {
    const complete = askReducer(askReducer(writing, doneAction), {
      type: "revealed",
      now: 5000,
    });
    const failed = askReducer(writing, { type: "fail", now: 3000, error: GENERIC });
    const stopped = askReducer(writing, stop("Usa"));
    for (const state of [initial, complete, failed, stopped]) {
      expect(askReducer(state, stop("otra cosa"))).toBe(state);
    }
  });

  test.each([
    ["searching", searching],
    ["generating", generating],
    ["writing", writing],
  ])("CA-3: stop desde %s sin done pasa a stopped con el texto de la pantalla", (_name, state) => {
    const s = askReducer(state, stop("Usa Depends", 4500));
    expect(s).toEqual({
      ...state,
      phase: "stopped",
      text: "Usa Depends",
      finishedAt: 4500,
    });
    expect(isBusy(s)).toBe(false);
  });

  test("CA-2: stop sin texto deja el texto vacío aunque se hubiera recibido", () => {
    const s = askReducer(writing, stop(""));
    expect(s.phase).toBe("stopped");
    expect(s.text).toBe("");
    expect(s.doneReceived).toBe(false);
    expect(s.notFound).toBe(false);
    expect(s.error).toBeNull();
    expect(s.retrievalMs).toBeNull();
  });

  test.each([
    ["searching", searching],
    ["generating", generating],
    ["writing", writing],
  ])("CA-5: stop con done recibido desde %s da lo mismo que revealed, en complete", (_name, base) => {
    const withText = askReducer(base, { type: "delta", text: "Texto entero." });
    const done = askReducer(withText, doneAction);
    const stopped = askReducer(done, stop("Tex", 6000));
    expect(stopped).toEqual(askReducer(done, { type: "revealed", now: 6000 }));
    expect(stopped.phase).toBe("complete");
    expect(stopped.text).toBe(done.text);
    expect(stopped.finishedAt).toBe(6000);
  });

  test.each([
    ["searching", searching],
    ["generating", generating],
  ])("CA-5: stop con done recibido desde %s, sin ningún delta, da lo mismo que revealed", (_name, base) => {
    const done = askReducer(base, doneAction);
    expect(done.doneReceived).toBe(true);
    expect(done.phase).toBe(base.phase);
    const stopped = askReducer(done, stop("", 6000));
    expect(stopped).toEqual(askReducer(done, { type: "revealed", now: 6000 }));
    expect(stopped.phase).not.toBe("stopped");
    expect(stopped.finishedAt).toBe(6000);
    expect(isBusy(stopped)).toBe(false);
  });

  test("CA-5: stop con done recibido ignora action.text", () => {
    const done = askReducer(writing, doneAction);
    expect(askReducer(done, stop("")).text).toBe("Usa Depends [1] y más.");
    expect(askReducer(done, stop("")).phase).toBe("complete");
  });

  test("CA-5: stop con done recibido en not_found da lo mismo que revealed", () => {
    const w = askReducer(generating, { type: "delta", text: NO_ANSWER });
    const done = askReducer(w, { type: "done", llmCalled: false, retrievalMs: 900 });
    const stopped = askReducer(done, stop("", 6000));
    expect(stopped).toEqual(askReducer(done, { type: "revealed", now: 6000 }));
    expect(stopped.phase).toBe("not_found");
    expect(stopped.retrievalMs).toBe(900);
  });

  test("CA-8: un stopped no cambia con ninguna acción posterior salvo submit", () => {
    const stopped = askReducer(writing, stop("Usa"));
    const later = [
      { type: "sources", sources },
      { type: "delta", text: "más" },
      { type: "done", llmCalled: true, retrievalMs: 1 },
      { type: "revealed", now: 9000 },
      { type: "fail", now: 9000, error: GENERIC },
      {
        type: "saved",
        answer: { text: "x", sources, savedAt: "2026-12-17" },
        now: 9000,
      },
      stop("otro", 9000),
    ] as const;
    for (const action of later) {
      expect(askReducer(stopped, action)).toEqual(stopped);
    }
  });

  test("CA-9: submit después de stopped limpia todo y suma el id", () => {
    const stopped = askReducer(writing, stop("Usa"));
    expect(askReducer(stopped, { type: "submit", question: "otra", now: 7000 })).toEqual({
      phase: "searching",
      id: 2,
      question: "otra",
      text: "",
      sources: null,
      doneReceived: false,
      startedAt: 7000,
      finishedAt: null,
      notFound: false,
      error: null,
      retrievalMs: null,
      savedAt: null,
    });
  });

  test("CA-3: visibleText en stopped devuelve el texto tal cual, también si empieza como la frase", () => {
    expect(visibleText(askReducer(searching, stop("No")))).toBe("No");
    expect(visibleText(askReducer(searching, stop("No enc")))).toBe("No enc");
    expect(visibleText(askReducer(writing, stop("Usa Depends")))).toBe("Usa Depends");
    expect(visibleText(askReducer(searching, stop("")))).toBe("");
  });

  test("CA-4: shownSources en stopped devuelve las fuentes si hay texto", () => {
    expect(shownSources(askReducer(writing, stop("Usa Depends")))).toEqual(sources);
  });

  test("CA-2: shownSources en stopped sin texto devuelve una lista vacía", () => {
    expect(shownSources(askReducer(writing, stop("")))).toEqual([]);
  });

  test("CA-4: shownSources en stopped con texto pero sin sources devuelve una lista vacía", () => {
    const w = askReducer(searching, { type: "delta", text: "parcial" });
    expect(shownSources(askReducer(w, stop("parcial")))).toEqual([]);
  });
});
