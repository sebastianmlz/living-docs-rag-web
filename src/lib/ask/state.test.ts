import { describe, expect, test } from "vitest";

import { askReducer, completedSeconds, isBusy } from "./state";

type State = Parameters<typeof askReducer>[0];

const initial: State = {
  phase: "idle",
  id: 0,
  question: "",
  text: "",
  doneReceived: false,
  startedAt: 0,
  finishedAt: null,
};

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
      doneReceived: false,
      startedAt: 1000,
      finishedAt: null,
    });
  });

  test("CA-5: sources lleva de searching a generating", () => {
    const s = askReducer(searching, { type: "sources" });
    expect(s.phase).toBe("generating");
  });

  test("CA-5: el primer delta lleva a writing y agrega el texto", () => {
    const g = askReducer(searching, { type: "sources" });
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
    expect(askReducer(w, { type: "sources" })).toBe(w);
    expect(askReducer(initial, { type: "sources" })).toBe(initial);
  });

  test("CA-8: done solo marca doneReceived y no cambia la fase", () => {
    const w = askReducer(searching, { type: "delta", text: "x" });
    const d = askReducer(w, { type: "done" });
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
    const d = askReducer(w, { type: "done" });
    const c = askReducer(d, { type: "revealed", now: 5000 });
    expect(c.phase).toBe("complete");
    expect(c.finishedAt).toBe(5000);
  });

  test("CA-8: revealed en idle o ya completa no cambia nada", () => {
    expect(askReducer(initial, { type: "revealed", now: 1 })).toEqual(initial);
    const c = askReducer(
      askReducer(askReducer(searching, { type: "delta", text: "x" }), {
        type: "done",
      }),
      { type: "revealed", now: 5000 },
    );
    expect(askReducer(c, { type: "revealed", now: 9000 })).toEqual(c);
  });

  test("CA-10: fail conserva el texto y pasa a failed", () => {
    const w = askReducer(searching, { type: "delta", text: "Texto parcial" });
    const f = askReducer(w, { type: "fail", now: 3000 });
    expect(f.phase).toBe("failed");
    expect(f.text).toBe("Texto parcial");
    expect(f.finishedAt).toBe(3000);
  });

  test("CA-10: fail fuera de una pregunta en curso no cambia nada", () => {
    expect(askReducer(initial, { type: "fail", now: 1 })).toEqual(initial);
  });

  test("CA-9: submit después de complete limpia todo y suma el id", () => {
    const c = askReducer(
      askReducer(askReducer(searching, { type: "delta", text: "viejo" }), {
        type: "done",
      }),
      { type: "revealed", now: 5000 },
    );
    const s = askReducer(c, { type: "submit", question: "otra", now: 7000 });
    expect(s).toEqual({
      phase: "searching",
      id: 2,
      question: "otra",
      text: "",
      doneReceived: false,
      startedAt: 7000,
      finishedAt: null,
    });
  });

  test("CA-8: isBusy es true solo en searching, generating y writing", () => {
    const g = askReducer(searching, { type: "sources" });
    const w = askReducer(g, { type: "delta", text: "x" });
    const c = askReducer(askReducer(w, { type: "done" }), {
      type: "revealed",
      now: 2000,
    });
    const f = askReducer(w, { type: "fail", now: 2000 });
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
