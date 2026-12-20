import type { Page } from "@playwright/test";

// `opacity` es null si el aviso no está en pantalla; `asked`, si ya se ve la pregunta en lugar de la portada.
type Sample = { at: number; opacity: number | null; asked: boolean };
// Las transiciones de opacidad del aviso que empezaron. Llegan aunque la página no pinte ningún cuadro.
type Fade = { at: number; exiting: boolean };
type Record = { sentAt: number | null; samples: Sample[]; fades: Fade[] };

// Anota en cada cuadro, desde ahora, la opacidad con la que se ve el aviso de carga, cuándo se envió el
// formulario y cada transición de opacidad del aviso. Con la máquina ocupada hay pocos cuadros, y un fundido
// de 120 ms puede caer entero entre dos: por eso el fundido se prueba con las transiciones, no con los cuadros.
export async function recordNotice(page: Page) {
  await page.evaluate(() => {
    const record: Record = { sentAt: null, samples: [], fades: [] };
    (window as unknown as { __notice: Record }).__notice = record;
    document.addEventListener("submit", () => (record.sentAt = performance.now()), true);
    document.addEventListener(
      "transitionrun",
      (event) => {
        const target = event.target as Element;
        if (event.propertyName !== "opacity" || !target.matches('[data-testid="wake-notice"]')) return;
        record.fades.push({ at: performance.now(), exiting: target.hasAttribute("data-exiting") });
      },
      true,
    );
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
      const asked = document.querySelector('[data-testid="answer"]') !== null;
      record.samples.push({ at: performance.now(), opacity, asked });
      requestAnimationFrame(tick);
    };
    tick();
  });

  return () => page.evaluate(() => (window as unknown as { __notice: Record }).__notice);
}
