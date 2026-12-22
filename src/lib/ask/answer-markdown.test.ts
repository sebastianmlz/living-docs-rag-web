import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { describe, expect, test } from "vitest";

import { answerMarkdown } from "./answer-markdown";

const sources = [
  {
    id: 1,
    section: "Query Parameters > Optional parameters",
    url: "https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters",
    path: "tutorial/query-params.md",
  },
  {
    id: 2,
    section: "Path Parameters",
    url: "https://fastapi.tiangolo.com/tutorial/path-params/",
    path: "tutorial/path-params.md",
  },
  {
    id: 5,
    section: "Query Parameters and String Validations",
    url: "https://fastapi.tiangolo.com/tutorial/query-params-str-validations/",
    path: "tutorial/query-params-str-validations.md",
  },
];

const base = {
  question: "¿Cómo declaro un parámetro de query opcional?",
  text: "Puedes declararlo con `None` [1][5].",
  sources,
  cited: new Set([1, 5]) as ReadonlySet<number> | null,
  sourcesTitle: "Fuentes",
};

describe("answerMarkdown", () => {
  test("CA-2: el ejemplo del contrato, entero y sin salto final", () => {
    expect(answerMarkdown(base)).toBe(
      [
        "## ¿Cómo declaro un parámetro de query opcional?",
        "",
        "Puedes declararlo con `None` [1][5].",
        "",
        "### Fuentes",
        "",
        "- [1] [Query Parameters › Optional parameters](https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters)",
        "- [5] [Query Parameters and String Validations](https://fastapi.tiangolo.com/tutorial/query-params-str-validations/)",
      ].join("\n"),
    );
  });

  test("CA-2: el título de la sección sigue al idioma recibido", () => {
    expect(answerMarkdown({ ...base, sourcesTitle: "Sources" })).toContain(
      "\n\n### Sources\n\n",
    );
  });

  test("CA-2: las fuentes no citadas no salen y los números no cambian", () => {
    const out = answerMarkdown(base);
    expect(out).not.toContain("[2]");
    expect(out).not.toContain("Path Parameters");
    expect(out).toContain("- [5] ");
    expect(out).not.toContain("- [2] ");
  });

  test("CA-2: las fuentes salen en el orden recibido, no el de las citas", () => {
    const out = answerMarkdown({ ...base, cited: new Set([5, 1]) });
    expect(out.indexOf("- [1] ")).toBeLessThan(out.indexOf("- [5] "));
  });

  test("CA-3: con cited vacío no hay sección Fuentes", () => {
    expect(answerMarkdown({ ...base, cited: new Set() })).toBe(
      "## ¿Cómo declaro un parámetro de query opcional?\n\nPuedes declararlo con `None` [1][5].",
    );
  });

  test("CA-3: sin fuentes no hay sección Fuentes", () => {
    const out = answerMarkdown({ ...base, sources: [], cited: new Set() });
    expect(out).not.toContain("Fuentes");
    expect(out.endsWith("[1][5].")).toBe(true);
  });

  test("CA-3: con cited en null salen todas las fuentes", () => {
    const out = answerMarkdown({ ...base, cited: null });
    expect(out).toContain("- [1] ");
    expect(out).toContain("- [2] [Path Parameters](https://fastapi.tiangolo.com/tutorial/path-params/)");
    expect(out).toContain("- [5] ");
  });

  test("CA-2: los saltos de la pregunta pasan a un espacio", () => {
    const out = answerMarkdown({
      ...base,
      question: "  hola\n\n  mundo \t  otra\r\nvez ",
      cited: new Set(),
    });
    expect(out.startsWith("## hola mundo otra vez\n\n")).toBe(true);
  });

  test("CA-2: ¿Qué hace __init__? escapa los guiones bajos", () => {
    const out = answerMarkdown({
      ...base,
      question: "¿Qué hace __init__?",
      cited: new Set(),
    });
    expect(out.split("\n")[0]).toBe("## ¿Qué hace \\_\\_init\\_\\_?");
  });

  test.each([
    ["formato", "\\* `a` *b* _c_ [d](e) <f@g.h> &amp; ~i~ #"],
    ["barra invertida y corchetes", "\\(x) \\! [d](e) a]b [c"],
  ])(
    "CA-2: una pregunta con %s se lee igual al mostrarse",
    (_name, question) => {
      const out = answerMarkdown({ ...base, question, cited: new Set() });
      const tree = unified().use(remarkParse).use(remarkGfm).parse(out);
      const heading = tree.children[0];
      expect(heading.type).toBe("heading");
      const textOf = (node: unknown): string => {
        const n = node as { value?: string; children?: unknown[] };
        if (typeof n.value === "string") return n.value;
        return (n.children ?? []).map(textOf).join("");
      };
      expect(textOf(heading)).toBe(question);
      expect(tree.children).toHaveLength(2);
    },
  );

  test("CA-2: el texto pierde líneas vacías iniciales y saltos finales", () => {
    const out = answerMarkdown({
      ...base,
      text: "\n\n  \nHola\n\nmundo  \n\n",
      cited: new Set(),
    });
    expect(out).toBe(`## ${base.question}\n\nHola\n\nmundo`);
  });

  test("CA-2: la sangría de la primera línea con texto se conserva", () => {
    const solo = answerMarkdown({
      ...base,
      text: "    codigo()\nmás",
      cited: new Set(),
    });
    expect(solo).toBe(`## ${base.question}\n\n    codigo()\nmás`);

    const trasVacia = answerMarkdown({
      ...base,
      text: "\n\n    codigo()",
      cited: new Set(),
    });
    expect(trasVacia).toBe(`## ${base.question}\n\n    codigo()`);
  });

  test("CA-2: la ruta de tres tramos y las comillas invertidas van tal cual", () => {
    const out = answerMarkdown({
      ...base,
      sources: [
        {
          id: 3,
          section: "A > B > `Query` params",
          url: "https://fastapi.tiangolo.com/a/",
          path: "a.md",
        },
      ],
      cited: new Set([3]),
    });
    expect(out).toContain("- [3] [A › B › `Query` params](https://fastapi.tiangolo.com/a/)");
  });

  test("CA-2: una url javascript: sale sin link", () => {
    const out = answerMarkdown({
      ...base,
      sources: [
        { id: 5, section: "X > Ruta", url: "javascript:alert(1)", path: "x.md" },
      ],
      cited: new Set([5]),
    });
    expect(out).toContain("\n- [5] X › Ruta");
    expect(out).not.toContain("javascript");
    expect(out).not.toContain("](");
  });

  const parse = (md: string) =>
    unified().use(remarkParse).use(remarkGfm).parse(md);
  const textOf = (node: unknown): string => {
    const n = node as { value?: string; children?: unknown[] };
    if (typeof n.value === "string") return n.value;
    return (n.children ?? []).map(textOf).join("");
  };
  type Node = { type: string; url?: string; depth?: number; children?: Node[] };
  const links = (node: Node): Node[] =>
    (node.type === "link" ? [node] : []).concat(
      (node.children ?? []).flatMap(links),
    );

  test.each([
    ["https://example.com/a_b", "https://example.com/a_b"],
    ["HTTPS://example.com/a_b", "HTTPS://example.com/a_b"],
    ["www.example.com/a_b", "http://www.example.com/a_b"],
    ["WWW.example.com/a_b", "http://WWW.example.com/a_b"],
  ])(
    "CA-2: una pregunta con la dirección %s se lee igual y el link va a la original",
    (address, url) => {
      const question = `¿Sirve ${address} hoy?`;
      const out = answerMarkdown({ ...base, question, cited: new Set() });
      const tree = parse(out);
      const heading = tree.children[0] as Node;
      expect(heading.type).toBe("heading");
      expect(textOf(heading)).toBe(question);
      expect(links(heading).map((link) => link.url)).toEqual([url]);
      expect(tree.children).toHaveLength(2);
    },
  );

  test.each([
    ["```python", "```", "```python\nprint(1)"],
    ["~~~", "~~~", "~~~\nprint(1)"],
    ["cuatro comillas con ``` adentro", "````", "````md\n```\nprint(1)"],
  ])(
    "CA-2: un bloque sin cerrar (%s) se cierra antes de las fuentes",
    (_name, closing, code) => {
      const out = answerMarkdown({
        ...base,
        text: `Mira [1]:\n\n${code}`,
      });
      expect(out).toContain(`${code}\n${closing}\n\n### Fuentes\n\n- [1] `);
      const tree = parse(out);
      const heading = tree.children.find(
        (node) => node.type === "heading" && (node as Node).depth === 3,
      );
      expect(heading && textOf(heading)).toBe("Fuentes");
      const code_ = tree.children.filter((node) => node.type === "code");
      expect(code_).toHaveLength(1);
      expect(textOf(code_[0])).not.toContain("Fuentes");
      const urls = links(tree as unknown as Node).map((link) => link.url);
      expect(urls).toContain(sources[0].url);
      expect(urls).toContain(sources[2].url);
    },
  );

  test("CA-2: un bloque sin cerrar dentro de una lista se cierra con la misma sangría", () => {
    const out = answerMarkdown({
      ...base,
      text: "- paso [1]\n\n  ```py\n  x = 1",
    });
    expect(out).toContain("  ```py\n  x = 1\n  ```\n\n### Fuentes\n\n");
    const tree = parse(out);
    const heading = tree.children.find(
      (node) => node.type === "heading" && (node as Node).depth === 3,
    );
    expect(heading && textOf(heading)).toBe("Fuentes");
    expect(links(tree as unknown as Node).map((link) => link.url)).toContain(
      sources[2].url,
    );
  });

  test("CA-2: un bloque bien cerrado no cambia", () => {
    const out = answerMarkdown({
      ...base,
      text: "Mira [1]:\n\n```python\nprint(1)\n```",
    });
    expect(out).toContain("```python\nprint(1)\n```\n\n### Fuentes\n\n- [1] ");
    expect(out).not.toContain("```\n```");
  });

  test("una cita pegada al cierre de un bloque se copia fuera del código", () => {
    const out = answerMarkdown({
      ...base,
      text: "Así:\n\n```python\nprint(1)\n``` [1]\n\nY listo.",
    });
    expect(out).toContain("print(1)\n```\n\n[1]\n\nY listo.\n\n### Fuentes");
  });

  test("CA-3: un bloque sin cerrar no se toca si no hay fuentes citadas", () => {
    const out = answerMarkdown({
      ...base,
      text: "Mira:\n\n```python\nprint(1)",
      cited: new Set(),
    });
    expect(out).toBe(`## ${base.question}\n\nMira:\n\n\`\`\`python\nprint(1)`);
  });
});
