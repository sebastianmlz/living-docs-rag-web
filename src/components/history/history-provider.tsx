"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

import type { HistoryEntry } from "@/lib/ask/history";
import { readHistory } from "@/lib/ask/history-storage";

export type HistoryValue = {
  open: boolean;
  entries: readonly HistoryEntry[];
  setOpen: (open: boolean) => void;
};

const HistoryContext = createContext<HistoryValue | null>(null);

export function HistoryProvider({ children }: { children: ReactNode }) {
  const [open, setOpenState] = useState(false);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);

  const setOpen = useCallback((next: boolean) => {
    // Lee del navegador solo al abrir el panel: así SSR e hidratación coinciden y recoge lo guardado en otras pestañas.
    if (next) {
      setEntries(readHistory());
    }
    setOpenState(next);
  }, []);

  const value = useMemo<HistoryValue>(
    () => ({ open, entries, setOpen }),
    [open, entries, setOpen],
  );

  return <HistoryContext value={value}>{children}</HistoryContext>;
}

export function useHistory(): HistoryValue | null {
  return useContext(HistoryContext);
}
