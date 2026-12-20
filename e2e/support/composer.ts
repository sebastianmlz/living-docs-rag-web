import type { Locator, Page } from "@playwright/test";

// Espera a que React haya tomado la caja. Antes, el campo se puede escribir pero Enter no hace nada, y
// `press` no reintenta: con la máquina ocupada, el test se queda esperando una respuesta que nadie pidió.
export function hydrated(box: Locator): Promise<void> {
  return box.evaluate(async (el) => {
    // `MessageChannel` y no `setTimeout`: el reloj falso de algunos tests no lo detiene.
    while (!Object.keys(el).some((key) => key.startsWith("__reactProps"))) {
      await new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(null);
      });
    }
  });
}

// Borde superior (en la pantalla) del contenedor fijo de la caja: el ancestro `sticky` o `fixed` del
// campo de texto. Incluye el aviso de carga, que va dentro de ese contenedor, encima del campo.
export function composerTop(page: Page, boxName: string): Promise<number> {
  return page.getByRole("textbox", { name: boxName }).evaluate((textarea) => {
    let node = textarea.parentElement;
    while (node && !["sticky", "fixed"].includes(getComputedStyle(node).position)) {
      node = node.parentElement;
    }
    if (!node) throw new Error("La caja ya no está fija al pie");
    return node.getBoundingClientRect().top;
  });
}
