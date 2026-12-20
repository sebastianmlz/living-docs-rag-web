import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HISTORY_KEY, type HistoryEntry } from "./history";
import {
  clearHistory,
  readHistory,
  removeFromHistory,
  saveToHistory,
} from "./history-storage";

const source = {
  id: 1,
  section: "Path Parameters",
  url: "https://fastapi.tiangolo.com/tutorial/path-params/",
  path: "tutorial/path-params.md",
};

function entry(n: number): HistoryEntry {
  return {
    question: `Pregunta ${n}`,
    savedAt: "2026-12-19",
    text: `Respuesta ${n} [1]`,
    sources: [source],
  };
}

function stored(): unknown {
  const value = window.localStorage.getItem(HISTORY_KEY);
  return value === null ? null : JSON.parse(value);
}

function seed(entries: HistoryEntry[]) {
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("history-storage", () => {
  it("CA-1: guarda y lee, con la más reciente primero", () => {
    expect(readHistory()).toEqual([]);
    expect(saveToHistory(entry(1))).toEqual([entry(1)]);
    expect(saveToHistory(entry(2))).toEqual([entry(2), entry(1)]);
    expect(readHistory()).toEqual([entry(2), entry(1)]);
    expect(stored()).toEqual([entry(2), entry(1)]);
  });

  it("CA-2: guardar la misma pregunta la reemplaza", () => {
    saveToHistory(entry(1));
    const again = { ...entry(1), text: "Nuevo" };
    expect(saveToHistory(again)).toEqual([again]);
    expect(stored()).toEqual([again]);
  });

  it("CA-3: guarda como mucho 20", () => {
    for (let i = 1; i <= 21; i++) saveToHistory(entry(i));
    const list = readHistory();
    expect(list).toHaveLength(20);
    expect(list[0]).toEqual(entry(21));
    expect(list).not.toContainEqual(entry(1));
  });

  it("CA-9: quita una entrada y devuelve cómo quedó la lista", () => {
    seed([entry(1), entry(2), entry(3)]);
    expect(removeFromHistory("pregunta 2")).toEqual([entry(1), entry(3)]);
    expect(stored()).toEqual([entry(1), entry(3)]);
  });

  it("CA-9: vaciar borra la clave y devuelve una lista vacía", () => {
    seed([entry(1)]);
    expect(clearHistory()).toEqual([]);
    expect(window.localStorage.getItem(HISTORY_KEY)).toBeNull();
    expect(readHistory()).toEqual([]);
  });

  it("CA-11: una entrada escrita por otra pestaña entre dos guardados se conserva", () => {
    saveToHistory(entry(1));
    // La otra pestaña guarda directo en localStorage.
    seed([entry(2), entry(1)]);
    expect(saveToHistory(entry(3))).toEqual([entry(3), entry(2), entry(1)]);
    expect(stored()).toEqual([entry(3), entry(2), entry(1)]);
  });

  it("CA-11: quitar también parte de lo guardado en ese momento", () => {
    saveToHistory(entry(1));
    seed([entry(2), entry(1)]);
    expect(removeFromHistory("Pregunta 1")).toEqual([entry(2)]);
  });

  it("CA-10: con setItem que lanza, guardar y quitar dan null y lo guardado no cambia", () => {
    seed([entry(1), entry(2)]);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("cuota");
    });
    expect(saveToHistory(entry(3))).toBeNull();
    expect(removeFromHistory("Pregunta 1")).toBeNull();
    vi.restoreAllMocks();
    expect(stored()).toEqual([entry(1), entry(2)]);
  });

  it("CA-10: con removeItem que lanza, vaciar da null y lo guardado no cambia", () => {
    seed([entry(1), entry(2)]);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    expect(clearHistory()).toBeNull();
    vi.restoreAllMocks();
    expect(stored()).toEqual([entry(1), entry(2)]);
  });

  it("CA-10: si solo getItem lanza, no se escribe y no se pierde nada", () => {
    seed([entry(1), entry(2)]);
    const getItem = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("bloqueado");
      });
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    expect(readHistory()).toEqual([]);
    expect(saveToHistory(entry(3))).toBeNull();
    expect(removeFromHistory("Pregunta 1")).toBeNull();
    expect(setItem).not.toHaveBeenCalled();

    getItem.mockRestore();
    expect(readHistory()).toEqual([entry(1), entry(2)]);
  });

  it("CA-10: un contenido dañado se reemplaza solo con la entrada nueva", () => {
    window.localStorage.setItem(HISTORY_KEY, "{");
    expect(readHistory()).toEqual([]);
    expect(saveToHistory(entry(1))).toEqual([entry(1)]);
    expect(stored()).toEqual([entry(1)]);
  });

  it("CA-10: si una entrada está dañada, al guardar se conservan las otras", () => {
    window.localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify([entry(1), { question: "rota" }, entry(2)]),
    );
    expect(saveToHistory(entry(3))).toEqual([entry(3), entry(1), entry(2)]);
    expect(stored()).toEqual([entry(3), entry(1), entry(2)]);
  });

  it("CA-10: si acceder a window.localStorage lanza, ninguna lanza", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(readHistory()).toEqual([]);
    expect(saveToHistory(entry(1))).toBeNull();
    expect(removeFromHistory("Pregunta 1")).toBeNull();
    expect(clearHistory()).toBeNull();
  });
});
