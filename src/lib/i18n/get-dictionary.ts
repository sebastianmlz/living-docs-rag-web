import { en } from "./dictionaries/en";
import { es, type Dictionary } from "./dictionaries/es";
import type { Locale } from "./locales";

const dictionaries: Record<Locale, Dictionary> = {
  es,
  en,
};

export type { Dictionary };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
