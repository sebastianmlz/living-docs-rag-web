"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { type Dictionary, getDictionary } from "@/lib/i18n/get-dictionary";
import {
  LANG_COOKIE,
  LANG_COOKIE_MAX_AGE,
  type Locale,
} from "@/lib/i18n/locales";

type LanguageContextValue = {
  lang: Locale;
  dict: Dictionary;
  selectLanguage: (locale: Locale) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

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

type LanguageProviderProps = {
  initialLocale: Locale;
  children: ReactNode;
};

export function LanguageProvider({
  initialLocale,
  children,
}: LanguageProviderProps) {
  const [lang, setLang] = useState<Locale>(initialLocale);
  const dict = getDictionary(lang);

  useEffect(() => {
    syncDocumentMetadata(lang, dict);
  }, [lang, dict]);

  const selectLanguage = useCallback((next: Locale) => {
    persistLocale(next);
    setLang((current) => (current === next ? current : next));
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, dict, selectLanguage }),
    [lang, dict, selectLanguage],
  );

  return <LanguageContext value={value}>{children}</LanguageContext>;
}

export function useLanguage(): LanguageContextValue {
  const value = useContext(LanguageContext);
  if (!value) {
    throw new Error("useLanguage debe usarse dentro de LanguageProvider");
  }
  return value;
}
