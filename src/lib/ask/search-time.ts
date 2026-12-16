import type { Locale } from "@/lib/i18n/locales";

const MIN_SECONDS = 0.1;

const FORMAT_OPTIONS: Intl.NumberFormatOptions = {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};

const formatters: Record<Locale, Intl.NumberFormat> = {
  es: new Intl.NumberFormat("es", FORMAT_OPTIONS),
  en: new Intl.NumberFormat("en", FORMAT_OPTIONS),
};

// Convierte milisegundos de búsqueda a segundos con un decimal y separador del idioma, mínimo 0,1.
export function formatSearchSeconds(ms: number, lang: Locale): string {
  const seconds = Math.max(MIN_SECONDS, ms / 1000);
  return formatters[lang].format(seconds);
}
