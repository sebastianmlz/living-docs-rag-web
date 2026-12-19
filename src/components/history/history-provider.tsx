"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";

import type { HistoryEntry } from "@/lib/ask/history";
import {
  clearHistory,
  readHistory,
  removeFromHistory,
} from "@/lib/ask/history-storage";

type OpenEntryHandler = (entry: HistoryEntry) => void;

export type HistoryValue = {
  open: boolean;
  busy: boolean;
  entries: readonly HistoryEntry[];
  setOpen: (open: boolean) => void;
  setBusy: (busy: boolean) => void;
  syncEntries: (entries: HistoryEntry[]) => void;
  selectEntry: (entry: HistoryEntry) => void;
  removeEntry: (question: string) => HistoryEntry[] | null;
  clearEntries: () => boolean;
  onOpenChangeComplete: (open: boolean) => void;
  registerOpen: (handler: OpenEntryHandler) => () => void;
};

const HistoryContext = createContext<HistoryValue | null>(null);

export function HistoryProvider({ children }: { children: ReactNode }) {
  const [open, setOpenState] = useState(false);
  const [busy, setBusyState] = useState(false);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const openRef = useRef(false);
  const busyRef = useRef(false);
  const openHandlerRef = useRef<OpenEntryHandler | null>(null);
  const pendingEntryRef = useRef<HistoryEntry | null>(null);

  const setOpen = useCallback((next: boolean) => {
    openRef.current = next;
    // Lee del navegador solo al abrir el panel: así SSR e hidratación coinciden y recoge lo guardado en otras pestañas.
    if (next) {
      pendingEntryRef.current = null;
      setEntries(readHistory());
    }
    setOpenState(next);
  }, []);

  const setBusy = useCallback((next: boolean) => {
    busyRef.current = next;
    setBusyState(next);
  }, []);

  const syncEntries = useCallback((next: HistoryEntry[]) => {
    if (openRef.current) {
      setEntries(next);
    }
  }, []);

  const selectEntry = useCallback((entry: HistoryEntry) => {
    if (busyRef.current) return;
    pendingEntryRef.current = entry;
    openRef.current = false;
    setOpenState(false);
  }, []);

  const removeEntry = useCallback((question: string) => {
    const next = removeFromHistory(question);
    if (next !== null) {
      setEntries(next);
    }
    return next;
  }, []);

  const clearEntries = useCallback(() => {
    const next = clearHistory();
    if (next === null) return false;
    setEntries(next);
    return true;
  }, []);

  // La conversación cambia recién cuando el panel terminó de cerrarse: así la transición no se pinta encima
  // y los lectores de pantalla oyen el anuncio de la página.
  const onOpenChangeComplete = useCallback((nextOpen: boolean) => {
    if (nextOpen || !pendingEntryRef.current) return;
    const entry = pendingEntryRef.current;
    pendingEntryRef.current = null;
    openHandlerRef.current?.(entry);
  }, []);

  const registerOpen = useCallback((handler: OpenEntryHandler) => {
    openHandlerRef.current = handler;
    return () => {
      if (openHandlerRef.current === handler) {
        openHandlerRef.current = null;
      }
    };
  }, []);

  const value = useMemo<HistoryValue>(
    () => ({
      open,
      busy,
      entries,
      setOpen,
      setBusy,
      syncEntries,
      selectEntry,
      removeEntry,
      clearEntries,
      onOpenChangeComplete,
      registerOpen,
    }),
    [
      open,
      busy,
      entries,
      setOpen,
      setBusy,
      syncEntries,
      selectEntry,
      removeEntry,
      clearEntries,
      onOpenChangeComplete,
      registerOpen,
    ],
  );

  return <HistoryContext value={value}>{children}</HistoryContext>;
}

export function useHistory(): HistoryValue | null {
  return useContext(HistoryContext);
}
