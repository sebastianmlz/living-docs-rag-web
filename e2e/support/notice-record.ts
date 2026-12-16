import type { Page } from "@playwright/test";

type Sample = { at: number; opacity: number | null }; // null: el aviso no está en pantalla
type Record = { sentAt: number | null; samples: Sample[] };

// Anota en cada cuadro, desde ahora, la opacidad con la que se ve el aviso de carga, y cuándo se
// envió el formulario. Sirve para ver un fundido, que una aserción con reintentos no detecta.
export async function recordNotice(page: Page) {
  await page.evaluate(() => {
    const record: Record = { sentAt: null, samples: [] };
    (window as unknown as { __notice: Record }).__notice = record;
    document.addEventListener("submit", () => (record.sentAt = performance.now()), true);
    const tick = () => {
      const notice = Array.from(document.querySelectorAll('[data-testid="wake-notice"]')).find(
        (node) => node.getClientRects().length > 0,
      );
      let opacity: number | null = null;
      if (notice) {
        opacity = 1;
        for (let node: Element | null = notice; node; node = node.parentElement) {
          opacity *= Number(getComputedStyle(node).opacity);
        }
      }
      record.samples.push({ at: performance.now(), opacity });
      requestAnimationFrame(tick);
    };
    tick();
  });

  return () => page.evaluate(() => (window as unknown as { __notice: Record }).__notice);
}
