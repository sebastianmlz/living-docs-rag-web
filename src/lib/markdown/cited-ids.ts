import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

import { separateFenceCitations } from "./fences";
import { rehypeCitations } from "./rehype-citations";
import type { HastNode } from "./rehype-word-fade";

export function citedIds(markdown: string, ids: ReadonlySet<number>): Set<number> {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    // Como en react-markdown, el HTML queda en nodos separados que no se renderizan.
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeCitations, { ids });

  const cited = new Set<number>();
  function collect(node: HastNode): void {
    const id = node.properties?.dataCitation;
    if (node.tagName === "sup" && typeof id === "string") {
      cited.add(Number(id));
    }
    node.children?.forEach(collect);
  }

  collect(processor.runSync(processor.parse(separateFenceCitations(markdown))));
  return cited;
}
