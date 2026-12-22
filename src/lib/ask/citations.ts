export function splitSection(
  section: string,
  fallback: string,
): { title: string; trail: string } {
  const parts = section
    .split(" > ")
    .map((part) => part.trim())
    .filter(Boolean);
  const title = parts.pop() ?? fallback;
  return { title, trail: parts.join(" › ") };
}

// Los títulos de la documentación traen código en Markdown (`APIRouter`). En la lista de fuentes y en
// las citas se muestran como texto; la respuesta copiada es Markdown y los conserva.
export function plainSection(
  section: string,
  fallback: string,
): { title: string; trail: string } {
  return splitSection(section.replace(/`([^`]+)`/g, "$1"), fallback);
}

export function safeUrl(url: string): string | null {
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export const CITATION_GROUP = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

export type CitationPart =
  | { type: "text"; value: string }
  | { type: "cite"; id: number };

export function splitCitations(
  value: string,
  ids: ReadonlySet<number>,
): CitationPart[] {
  const parts: CitationPart[] = [];
  let start = 0;

  for (const match of value.matchAll(CITATION_GROUP)) {
    const group = match[1].split(",").map(Number);
    // Solo avanzamos tras un grupo válido para conservar el resto como texto.
    if (!group.every((id) => ids.has(id))) continue;

    if (start < match.index) {
      parts.push({ type: "text", value: value.slice(start, match.index) });
    }
    for (const id of group) parts.push({ type: "cite", id });
    start = match.index + match[0].length;
  }

  if (start < value.length) {
    parts.push({ type: "text", value: value.slice(start) });
  }
  return parts;
}
