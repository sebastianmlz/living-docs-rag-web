export type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

const SKIP_TAGS = new Set(["pre", "code"]);
const TOKEN_RE = /\s+|\S+/g;
const WHITESPACE_ONLY_RE = /^\s*$/;

function splitTextNode(value: string): HastNode[] {
  if (WHITESPACE_ONLY_RE.test(value)) {
    return [{ type: "text", value }];
  }

  const tokens = value.match(TOKEN_RE);
  if (!tokens) {
    return [{ type: "text", value }];
  }

  return tokens.map((token) =>
    WHITESPACE_ONLY_RE.test(token)
      ? { type: "text", value: token }
      : {
          type: "element",
          tagName: "span",
          properties: { className: ["word"] },
          children: [{ type: "text", value: token }],
        },
  );
}

function isCitation(node?: HastNode): boolean {
  return node?.properties?.dataCitation !== undefined;
}

function walk(node: HastNode): void {
  if (node.type === "element" && node.tagName && SKIP_TAGS.has(node.tagName)) {
    return;
  }
  if (!Array.isArray(node.children)) {
    return;
  }

  const nextChildren: HastNode[] = [];
  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (isCitation(child)) {
      // Las citas contiguas saltan de línea juntas, salvo si exceden la columna.
      const start = i;
      while (isCitation(node.children[i + 1])) i++;
      if (start === i) {
        nextChildren.push(child);
      } else {
        nextChildren.push({
          type: "element",
          tagName: "span",
          properties: {
            className: ["inline-flex", "max-w-full", "flex-wrap", "align-middle"],
          },
          children: node.children.slice(start, i + 1),
        });
      }
    } else if (child.type === "text" && typeof child.value === "string") {
      nextChildren.push(...splitTextNode(child.value));
    } else {
      walk(child);
      nextChildren.push(child);
    }
  }
  node.children = nextChildren;
}

export function rehypeWordFade() {
  return (tree: HastNode): void => {
    walk(tree);
  };
}
