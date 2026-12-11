import {
  PREFERS_DARK_QUERY,
  resolveTheme,
  type Theme,
  THEME_STORAGE_KEY,
} from "./theme";

export function currentTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Puede fallar si el navegador bloquea el almacenamiento.
  }
}

export function readStoredTheme(): string | null {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function syncThemeFromPreference(): void {
  const prefersDark = window.matchMedia(PREFERS_DARK_QUERY).matches;
  applyTheme(resolveTheme(readStoredTheme(), prefersDark));
}
