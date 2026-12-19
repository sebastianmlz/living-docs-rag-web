"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { type Dictionary, getDictionary } from "@/lib/i18n/get-dictionary";
import {
  hasLocale,
  LANG_COOKIE,
  LANG_COOKIE_MAX_AGE,
  type Locale,
} from "@/lib/i18n/locales";
import { wordDelays } from "@/lib/i18n/word-delays";
import { prefersReducedMotion } from "@/lib/motion";

const LEAVE_DURATION_MS = 120;
const LEAVING_ATTR = "data-lang-leaving";

type LanguageContextValue = {
  lang: Locale;
  dict: Dictionary;
  selectLanguage: (locale: Locale) => void;
  switching: boolean;
};

export type LanguageSwap = {
  id: number;
  animated: boolean;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);
const LanguageSwapContext = createContext<LanguageSwap | null>(null);

const subscribe = () => () => {};

function shouldAnimateSwap(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    !prefersReducedMotion()
  );
}

function readLocaleCookie(): Locale | null {
  const prefix = `${LANG_COOKIE}=`;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      const value = trimmed.slice(prefix.length);
      return hasLocale(value) ? value : null;
    }
  }
  return null;
}

function persistLocale(locale: Locale) {
  document.cookie = `${LANG_COOKIE}=${locale}; path=/; max-age=${LANG_COOKIE_MAX_AGE}; samesite=lax`;
}

function syncDocumentMetadata(locale: Locale, dict: Dictionary) {
  if (document.documentElement.lang !== locale) {
    document.documentElement.lang = locale;
  }
  if (document.title !== dict.meta.title) {
    document.title = dict.meta.title;
  }
  const meta = document.head.querySelector('meta[name="description"]');
  if (meta && meta.getAttribute("content") !== dict.meta.description) {
    meta.setAttribute("content", dict.meta.description);
  }
}

function assignWordDelays() {
  const words = Array.from(
    document.querySelectorAll<HTMLElement>("[data-lang-text] .word"),
  ).filter((word) => word.getClientRects().length > 0);
  const delays = wordDelays(words.length);
  words.forEach((word, index) => {
    word.style.animationDelay = `${delays[index]}ms`;
  });
}

type LanguageProviderProps = {
  initialLocale: Locale;
  children: ReactNode;
};

export function LanguageProvider({
  initialLocale,
  children,
}: LanguageProviderProps) {
  // Al volver con Atrás el navegador puede restaurar HTML del idioma anterior: la cookie manda.
  const cookieLocale = useSyncExternalStore(
    subscribe,
    () => readLocaleCookie() ?? initialLocale,
    () => initialLocale,
  );
  const [selected, setSelected] = useState<Locale | null>(null);
  const [swap, setSwap] = useState<LanguageSwap>({ id: 0, animated: false });
  const [switching, setSwitching] = useState(false);
  const lang = selected ?? cookieLocale;
  const dict = getDictionary(lang);

  const langRef = useRef(lang);
  const leaveTimerRef = useRef<number | null>(null);
  const pendingLocaleRef = useRef<Locale | null>(null);

  const cancelLeave = useCallback(() => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    pendingLocaleRef.current = null;
    document.documentElement.removeAttribute(LEAVING_ATTR);
    setSwitching(false);
  }, []);

  const commitLocale = useCallback((target: Locale, animated: boolean) => {
    if (target === langRef.current) return;
    langRef.current = target;
    setSelected(target);
    setSwap((prev) => ({ id: prev.id + 1, animated }));
  }, []);

  useLayoutEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    syncDocumentMetadata(lang, dict);
  }, [lang, dict]);

  // Reparte las demoras en orden del DOM entre todas las palabras dibujadas, antes de pintar.
  useLayoutEffect(() => {
    if (swap.animated) assignWordDelays();
  }, [swap]);

  useEffect(() => cancelLeave, [cancelLeave]);

  // Si el navegador restaura la página del caché (Atrás) y la cookie cambió, sincroniza en el acto.
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const cookie = readLocaleCookie();
      if (!cookie) return;
      cancelLeave();
      commitLocale(cookie, false);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [cancelLeave, commitLocale]);

  const selectLanguage = useCallback(
    (next: Locale) => {
      persistLocale(next);

      if (!shouldAnimateSwap()) {
        cancelLeave();
        commitLocale(next, false);
        return;
      }

      if (next === langRef.current) {
        cancelLeave();
        return;
      }

      pendingLocaleRef.current = next;
      if (leaveTimerRef.current !== null) return;

      // Fija el idioma actual antes de re-renderizar: `persistLocale` ya cambió la cookie y
      // `useSyncExternalStore` leería el destino antes de terminar el borrado.
      setSelected((prev) => prev ?? langRef.current);
      document.documentElement.setAttribute(LEAVING_ATTR, "");
      setSwitching(true);
      leaveTimerRef.current = window.setTimeout(() => {
        leaveTimerRef.current = null;
        const target = pendingLocaleRef.current;
        pendingLocaleRef.current = null;
        document.documentElement.removeAttribute(LEAVING_ATTR);
        setSwitching(false);
        if (target) commitLocale(target, true);
      }, LEAVE_DURATION_MS);
    },
    [cancelLeave, commitLocale],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, dict, selectLanguage, switching }),
    [lang, dict, selectLanguage, switching],
  );

  return (
    <LanguageContext value={value}>
      <LanguageSwapContext value={swap}>{children}</LanguageSwapContext>
    </LanguageContext>
  );
}

export function useLanguage(): LanguageContextValue {
  const value = useContext(LanguageContext);
  if (!value) {
    throw new Error("useLanguage debe usarse dentro de LanguageProvider");
  }
  return value;
}

export function useLanguageSwap(): LanguageSwap | null {
  return useContext(LanguageSwapContext);
}
