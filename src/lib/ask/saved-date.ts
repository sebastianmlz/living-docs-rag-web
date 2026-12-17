import type { Locale } from "@/lib/i18n/locales";

const FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  dateStyle: "long",
  timeZone: "UTC",
};

const formatters: Record<Locale, Intl.DateTimeFormat> = {
  es: new Intl.DateTimeFormat("es", FORMAT_OPTIONS),
  en: new Intl.DateTimeFormat("en", FORMAT_OPTIONS),
};

// Formatea `AAAA-MM-DD` en UTC para que la fecha no cambie según el huso horario del visitante.
export function formatSavedDate(savedAt: string, lang: Locale): string {
  const [year, month, day] = savedAt.split("-").map(Number);
  return formatters[lang].format(new Date(Date.UTC(year, month - 1, day)));
}
