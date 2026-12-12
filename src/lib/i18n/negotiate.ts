import { hasLocale, type Locale } from "./locales";

export interface PickLocaleInput {
  cookie?: string;
  acceptLanguage?: string | null;
}

interface LanguageEntry {
  primary: string;
  quality: number;
}

function parseQuality(params: string[]): number {
  for (const param of params) {
    const trimmed = param.trim();
    if (!trimmed) continue;

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim().toLowerCase();
    if (key !== "q") continue;

    const rawValue = trimmed.slice(eqIndex + 1).trim();
    if (!rawValue) return 0;

    const value = Number(rawValue);
    return Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0;
  }

  return 1;
}

function parseAcceptLanguage(header: string): LanguageEntry[] {
  const entries: LanguageEntry[] = [];

  for (const part of header.split(",")) {
    const [rawTag, ...params] = part.split(";");
    const tag = rawTag?.trim() ?? "";

    if (!tag || tag === "*") continue;

    const quality = parseQuality(params);
    if (quality <= 0) continue;

    const primary = tag.split("-")[0]?.toLowerCase() ?? "";
    if (!primary || primary === "*") continue;

    entries.push({ primary, quality });
  }

  return entries.sort((a, b) => b.quality - a.quality);
}

// Elige el idioma a partir de la cookie guardada o del header Accept-Language.
export function pickLocale({ cookie, acceptLanguage }: PickLocaleInput): Locale {
  if (cookie && hasLocale(cookie)) {
    return cookie;
  }

  if (!acceptLanguage) {
    return "en";
  }

  const [preferred] = parseAcceptLanguage(acceptLanguage);
  return preferred?.primary === "es" ? "es" : "en";
}
