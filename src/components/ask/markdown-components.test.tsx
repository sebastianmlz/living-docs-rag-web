import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { describe, expect, test } from "vitest";

import { markdownComponents, MarkdownCopyTextsProvider } from "./markdown-components";

const texts = { copyCode: "Copiar código", copied: "Copiado" };

// Los mismos plugins de sintaxis y componentes que usa la respuesta en pantalla.
function render(markdown: string) {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <MarkdownCopyTextsProvider texts={texts}>
      <Markdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {markdown}
      </Markdown>
    </MarkdownCopyTextsProvider>,
  );
  return container;
}

describe("links del texto de una respuesta", () => {
  test.each([
    "https://fastapi.tiangolo.com/tutorial/#x",
    "http://example.com/a",
  ])("#67: %s queda como link en pestaña nueva", (url) => {
    const container = render(`Lee [la **guía** \`base\`](${url} "Título") ya.`);

    const links = container.querySelectorAll("a");
    expect(links).toHaveLength(1);
    const [link] = links;
    expect(link.getAttribute("href")).toBe(url);
    expect(link.getAttribute("title")).toBe("Título");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.classList).toContain("text-primary");
    expect(link.classList).toContain("underline");
    expect(link.textContent).toBe("la guía base");
    expect(link.querySelector("strong")?.textContent).toBe("guía");
    expect(link.querySelector("code")?.textContent).toBe("base");
  });

  test.each([
    ["relativo", "../tutorial/"],
    ["desde la raíz", "/tutorial/"],
    ["sin barra inicial", "tutorial/"],
    ["sin protocolo", "//fastapi.tiangolo.com/tutorial/"],
    ["ancla", "#x"],
    ["mailto", "mailto:hola@example.com"],
    ["javascript", "javascript:alert(1)"],
    ["data", "data:text/html,x"],
    ["vacío", ""],
  ])("#67: un link %s se muestra como texto, sin <a>", (_name, url) => {
    const container = render(`Lee [la **guía** \`base\`](${url}) ya.`);

    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("[href]")).toBeNull();
    expect(container.textContent).toBe("Lee la guía base ya.");
    expect(container.querySelector("strong")?.textContent).toBe("guía");
    expect(container.querySelector("code")?.textContent).toBe("base");
  });

  test("#67: un correo suelto, que GFM enlaza con mailto, queda como texto", () => {
    const container = render("Escribe a hola@example.com ya.");

    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toBe("Escribe a hola@example.com ya.");
  });
});
