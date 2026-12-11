export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";
export const PREFERS_DARK_QUERY = "(prefers-color-scheme: dark)";

const LIGHT: Theme = "light";
const DARK: Theme = "dark";

export function resolveTheme(
  stored: string | null,
  prefersDark: boolean,
): Theme {
  if (stored === LIGHT || stored === DARK) {
    return stored;
  }
  return prefersDark ? DARK : LIGHT;
}

export function nextTheme(theme: Theme): Theme {
  return theme === DARK ? LIGHT : DARK;
}

// Se construye solo con constantes de este módulo para ejecutarse antes del primer pintado sin riesgo de XSS.
export const THEME_SCRIPT = `(function(){try{var s=null;try{s=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}var p=window.matchMedia(${JSON.stringify(PREFERS_DARK_QUERY)}).matches;var t=s===${JSON.stringify(LIGHT)}||s===${JSON.stringify(DARK)}?s:p?${JSON.stringify(DARK)}:${JSON.stringify(LIGHT)};var r=document.documentElement;r.classList.toggle(${JSON.stringify(DARK)},t===${JSON.stringify(DARK)});r.style.colorScheme=t}catch(e){}})();`;
