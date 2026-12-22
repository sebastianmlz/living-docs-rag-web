export const LOCALES = ["es", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const LANG_COOKIE = "lang";

export const LANG_COOKIE_MAX_AGE = 31536000;

export const SITE_NAME = "living-docs-rag";

export const REPO_URL = "https://github.com/sebastianmlz/living-docs-rag-web";

export const LOCALE_LABELS = {
  es: { short: "ES", name: "Español" },
  en: { short: "EN", name: "English" },
} as const satisfies Record<Locale, { short: string; name: string }>;

export function hasLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}
