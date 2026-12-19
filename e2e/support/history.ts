import type { Page } from "@playwright/test";

import { HISTORY_KEY, type HistoryEntry } from "../../src/lib/ask/history";
import { sampleSources } from "./ask";

// Una entrada válida y distinguible. La 1 es la más reciente de una lista sembrada en orden.
export function sampleEntry(n: number): HistoryEntry {
  return {
    question: `Pregunta de prueba ${n}`,
    savedAt: `2026-12-${String(Math.max(1, 20 - n)).padStart(2, "0")}`,
    text: `Texto de la respuesta ${n}, con una cita [1].`,
    sources: sampleSources,
  };
}

// Escribe el historial antes de que cargue la página, una sola vez por pestaña: `addInitScript` corre
// también al recargar, y volvería a escribir lo que el test borró.
export async function seedHistory(page: Page, entries: readonly HistoryEntry[]) {
  await page.addInitScript(
    ({ key, value }) => {
      if (sessionStorage.getItem("history-seeded")) return;
      sessionStorage.setItem("history-seeded", "1");
      localStorage.setItem(key, value);
    },
    { key: HISTORY_KEY, value: JSON.stringify(entries) },
  );
}

// Igual que `seedHistory`, pero con el texto tal cual: sirve para un contenido dañado.
export async function seedRawHistory(page: Page, raw: string) {
  await page.addInitScript(
    ({ key, value }) => {
      if (sessionStorage.getItem("history-seeded")) return;
      sessionStorage.setItem("history-seeded", "1");
      localStorage.setItem(key, value);
    },
    { key: HISTORY_KEY, value: raw },
  );
}

// Lo que hay en `localStorage`, ya leído como JSON. Sin la clave, una lista vacía.
export async function storedHistory(page: Page): Promise<HistoryEntry[]> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw === null ? [] : (JSON.parse(raw) as HistoryEntry[]);
  }, HISTORY_KEY);
}
