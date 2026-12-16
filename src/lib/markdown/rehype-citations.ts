import { splitCitations } from "@/lib/ask/citations";

import type { HastNode } from "./rehype-word-fade";

const SKIP_TAGS = new Set(["pre", "code", "a"]);

function citationNode(id: number, occurrence: number): HastNode {
  const value = String(id);
  return {
    type: "element",
    tagName: "sup",
    properties: { dataCitation: value, dataCitationKey: String(occurrence) },
    children: [{ type: "text", value }],
  };
}

export function rehypeCitations({ ids }: { ids: ReadonlySet<number> }) {
  return (tree: HastNode): void => {
    if (ids.size === 0) return;
    let occurrence = 0;

    function walk(node: HastNode): void {
      const { children, tagName } = node;
      if (!children || (tagName && SKIP_TAGS.has(tagName))) return;

      const nextChildren: HastNode[] = [];
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        if (child.type !== "text") {
          walk(child);
          nextChildren.push(child);
          continue;
        }

        // Markdown puede repartir una cita entre varios nodos de texto.
        let value = child.value ?? "";
        while (children[i + 1]?.type === "text") {
          i++;
          value += children[i].value ?? "";
        }
        for (const part of splitCitations(value, ids)) {
          nextChildren.push(
            part.type === "text" ? part : citationNode(part.id, occurrence++),
          );
        }
      }
      node.children = nextChildren;
    }

    walk(tree);
  };
}
