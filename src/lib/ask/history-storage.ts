import {
  addEntry,
  HISTORY_KEY,
  type HistoryEntry,
  parseHistory,
  removeEntry,
} from "./history";

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readRaw(
  storage: Storage,
): { ok: true; raw: string | null } | { ok: false } {
  try {
    return { ok: true, raw: storage.getItem(HISTORY_KEY) };
  } catch {
    return { ok: false };
  }
}

function updateHistory(
  transform: (entries: HistoryEntry[]) => HistoryEntry[],
): HistoryEntry[] | null {
  const storage = getStorage();
  if (!storage) return null;

  // Si no se pudo leer, no se escribe: guardar encima pisaría el historial previo.
  const current = readRaw(storage);
  if (!current.ok) return null;

  const next = transform(parseHistory(current.raw));
  try {
    storage.setItem(HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

export function readHistory(): HistoryEntry[] {
  const storage = getStorage();
  if (!storage) return [];

  const current = readRaw(storage);
  return current.ok ? parseHistory(current.raw) : [];
}

export function saveToHistory(entry: HistoryEntry): HistoryEntry[] | null {
  return updateHistory((entries) => addEntry(entries, entry));
}

export function removeFromHistory(question: string): HistoryEntry[] | null {
  return updateHistory((entries) => removeEntry(entries, question));
}

export function clearHistory(): HistoryEntry[] | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    storage.removeItem(HISTORY_KEY);
    return [];
  } catch {
    return null;
  }
}
