import type { Page } from "@playwright/test";

// "ok": `writeText` guarda el texto. "reject": `writeText` rechaza. "missing": no hay `navigator.clipboard`.
export type ClipboardMode = "ok" | "reject" | "missing";

// Reemplaza `navigator.clipboard` en la página. Se llama antes de `goto`. El portapapeles real lo
// comparten todos los workers, así que ningún test lo toca. `texts()` devuelve todo lo copiado, en orden.
export async function stubClipboard(page: Page, mode: ClipboardMode = "ok") {
  await page.addInitScript((m) => {
    const w = window as unknown as { __copied?: string[] };
    w.__copied = [];
    const value =
      m === "missing"
        ? undefined
        : {
            writeText: (text: string) => {
              if (m === "reject") {
                return Promise.reject(new DOMException("denied", "NotAllowedError"));
              }
              w.__copied?.push(text);
              return Promise.resolve();
            },
          };
    Object.defineProperty(Navigator.prototype, "clipboard", {
      configurable: true,
      get: () => value,
    });
  }, mode);

  return {
    texts: () =>
      page.evaluate(() => (window as unknown as { __copied?: string[] }).__copied ?? []),
  };
}
