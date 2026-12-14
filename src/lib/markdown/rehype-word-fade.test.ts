import { describe, expect, test } from "vitest";

import { rehypeWordFade } from "./rehype-word-fade";

type Node = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
};

const text = (value: string): Node => ({ type: "text", value });
const el = (tagName: string, children: Node[]): Node => ({
  type: "element",
  tagName,
  properties: {},
  children,
});

function run(children: Node[]): Node {
  const tree: Node = { type: "root", children };
  (rehypeWordFade() as (tree: Node) => void)(tree);
  return tree;
}

function isWord(node: Node): boolean {
  if (node.type !== "element" || node.tagName !== "span") return false;
  const cls = node.properties?.className ?? node.properties?.class;
  const list = Array.isArray(cls) ? cls : String(cls ?? "").split(" ");
  return list.includes("word");
}

describe("rehypeWordFade", () => {
  test("CA-8: envuelve cada palabra de un p en span.word y deja los espacios como texto", () => {
    const tree = run([el("p", [text("hola mundo")])]);
    const kids = tree.children![0].children!;
    const words = kids.filter(isWord);
    expect(words).toHaveLength(2);
    expect(words.map((w) => w.children![0].value)).toEqual(["hola", "mundo"]);
    const spaces = kids.filter((k) => k.type === "text");
    expect(spaces.map((s) => s.value).join("")).toBe(" ");
  });

  test("CA-8: conserva el texto completo", () => {
    const tree = run([el("p", [text(" uno  dos ")])]);
    const kids = tree.children![0].children!;
    const joined = kids
      .map((k) => (k.type === "text" ? k.value : k.children![0].value))
      .join("");
    expect(joined).toBe(" uno  dos ");
  });

  test("CA-8: entra en elementos anidados como strong", () => {
    const tree = run([el("p", [el("strong", [text("negrita aqui")])])]);
    const strong = tree.children![0].children![0];
    expect(strong.children!.filter(isWord)).toHaveLength(2);
  });

  test("CA-7: no toca el contenido de pre ni de code", () => {
    const tree = run([
      el("pre", [el("code", [text("app = FastAPI()")])]),
      el("p", [el("code", [text("Depends ok")])]),
    ]);
    const preCode = tree.children![0].children![0];
    expect(preCode.children).toEqual([text("app = FastAPI()")]);
    const inline = tree.children![1].children![0];
    expect(inline.children).toEqual([text("Depends ok")]);
  });

  test("CA-4: no entra en sup con dataCitation", () => {
    const sup: Node = {
      type: "element",
      tagName: "sup",
      properties: { dataCitation: "1", dataCitationKey: "0" },
      children: [text("1")],
    };
    const tree = run([el("p", [sup])]);
    expect(tree.children![0].children![0].children).toEqual([text("1")]);
  });

  test("CA-5: las citas seguidas no se envuelven y la primera conserva su lugar al llegar otra", () => {
    const cite = (id: string, key: string): Node => ({
      type: "element",
      tagName: "sup",
      properties: { dataCitation: id, dataCitationKey: key },
      children: [text(id)],
    });
    const one = run([el("p", [text("Dice "), cite("1", "0")])]);
    const two = run([el("p", [text("Dice "), cite("1", "0"), cite("2", "1")])]);

    const withOne = one.children![0].children!;
    const withTwo = two.children![0].children!;
    const tags = (kids: Node[]) => kids.map((k) => k.tagName ?? k.type);
    expect(tags(withTwo).slice(-2)).toEqual(["sup", "sup"]);
    // La primera cita queda en el mismo lugar y con el mismo padre en las dos pasadas.
    const idx = withOne.findIndex((k) => k.tagName === "sup");
    expect(withTwo[idx].tagName).toBe("sup");
    expect(withTwo[idx].properties?.dataCitationKey).toBe("0");
  });
});
