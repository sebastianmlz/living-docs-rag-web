import type { Page } from "@playwright/test";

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
