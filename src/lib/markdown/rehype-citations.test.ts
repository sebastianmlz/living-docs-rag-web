import { describe, expect, test } from "vitest";

import { rehypeCitations } from "./rehype-citations";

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

function run(children: Node[], ids: number[] = [1, 2]): Node {
  const tree: Node = { type: "root", children };
  const transform = rehypeCitations({ ids: new Set(ids) }) as (tree: Node) => void;
  transform(tree);
  return tree;
}

const isCite = (n: Node) => n.type === "element" && n.tagName === "sup";
const cites = (n: Node): Node[] => (n.children ?? []).filter(isCite);

describe("rehypeCitations", () => {
  test("CA-4: cambia [n][m] por dos sup con el id y el número de aparición", () => {
    const tree = run([el("p", [text("a [1][2] b")])]);
    const kids = tree.children![0].children!;
    expect(kids.map((k) => k.type)).toEqual(["text", "element", "element", "text"]);
    expect(kids[0].value).toBe("a ");
    expect(kids[3].value).toBe(" b");
    expect(kids[1].properties).toMatchObject({ dataCitation: "1", dataCitationKey: "0" });
    expect(kids[2].properties).toMatchObject({ dataCitation: "2", dataCitationKey: "1" });
    expect(kids[1].children).toEqual([text("1")]);
  });

  test("CA-4: el número de aparición sigue entre párrafos", () => {
    const tree = run([el("p", [text("[1]")]), el("p", [text("[1]")])]);
    const keys = tree.children!.flatMap(cites).map((c) => c.properties?.dataCitationKey);
    expect(keys).toEqual(["0", "1"]);
  });

  test("CA-4: junta nodos de texto seguidos antes de buscar", () => {
    const tree = run([el("p", [text("x ["), text("1"), text("]")])]);
    const found = cites(tree.children![0]);
    expect(found).toHaveLength(1);
    expect(found[0].properties?.dataCitation).toBe("1");
  });

  test("CA-4: [1, 2] da dos citas", () => {
    const tree = run([el("p", [text("[1, 2].")])]);
    expect(cites(tree.children![0]).map((c) => c.properties?.dataCitation)).toEqual(["1", "2"]);
  });

  test("CA-4: no toca pre, code ni a", () => {
    const tree = run([
      el("pre", [el("code", [text("x = [1]")])]),
      el("p", [el("code", [text("[1]")]), el("a", [text("ver [2]")])]),
    ]);
    expect(tree.children![0].children![0].children).toEqual([text("x = [1]")]);
    const p = tree.children![1];
    expect(p.children![0].children).toEqual([text("[1]")]);
    expect(p.children![1].children).toEqual([text("ver [2]")]);
    expect(JSON.stringify(tree)).not.toContain("dataCitation");
  });

  test("CA-4: un número sin fuente queda como texto", () => {
    const tree = run([el("p", [text("ver [7] y [1-3]")])]);
    expect(tree.children![0].children).toEqual([text("ver [7] y [1-3]")]);
  });

  test("CA-4: con ids vacío el árbol no cambia", () => {
    const tree = run([el("p", [text("a [1]"), text(" b")])], []);
    expect(JSON.stringify(tree)).not.toContain("dataCitation");
    expect(tree.children![0].children!.map((k) => k.value).join("")).toBe("a [1] b");
  });
});
