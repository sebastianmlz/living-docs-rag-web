type HastTextNode = {
  type: "text";
  value: string;
};

type HastParentNode = {
  type: string;
  children?: readonly HastNodeLike[];
};

export type HastNodeLike = HastTextNode | HastParentNode | { type: string };

const LANGUAGE_PREFIX = "language-";

export function languageOf(
  className?: string | readonly (string | number)[] | null,
): string {
  const classes = Array.isArray(className)
    ? className.map(String)
    : typeof className === "string"
      ? className.split(/\s+/)
      : [];

  for (const token of classes) {
    if (
      token.startsWith(LANGUAGE_PREFIX) &&
      token.length > LANGUAGE_PREFIX.length
    ) {
      return token.slice(LANGUAGE_PREFIX.length);
    }
  }

  return "text";
}

function collectText(node: HastNodeLike): string {
  if (
    node.type === "text" &&
    "value" in node &&
    typeof node.value === "string"
  ) {
    return node.value;
  }
  if ("children" in node && Array.isArray(node.children)) {
    return node.children.map(collectText).join("");
  }
  return "";
}

export function codeText(node: HastNodeLike): string {
  const raw = collectText(node);
  return raw.endsWith("\n") ? raw.slice(0, -1) : raw;
}
