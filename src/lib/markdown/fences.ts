const FENCE_OPEN = /^([ \t]*)(`{3,}|~{3,})(.*)$/;
const FENCE_WITH_CITATION =
  /^([ \t]*)(`{3,}|~{3,})[ \t]*(\[\d+(?:\s*,\s*\d+)*\].*)$/;
// La misma línea con la cita a medio llegar: solo puede ser la última del texto.
const FENCE_WITH_PARTIAL_CITATION = /^([ \t]*)(`{3,}|~{3,})[ \t]*(\[[\d,\s]*)$/;

export type OpenFence = { indent: string; char: string; length: number };

function closes(open: OpenFence, fence: string): boolean {
  return (
    fence.length >= open.length && fence === open.char.repeat(fence.length)
  );
}

// Devuelve el bloque de código que queda abierto después de `line`, o `null` si no hay ninguno.
export function fenceAfter(
  open: OpenFence | null,
  line: string,
): OpenFence | null {
  if (open !== null) return closes(open, line.trim()) ? null : open;

  const match = FENCE_OPEN.exec(line);
  if (!match) return null;
  const [, indent, fence, info] = match;
  const char = fence[0];
  if (char === "`" && info.includes("`")) return null;
  return { indent, char, length: fence.length };
}

// El modelo a veces cierra un bloque de código con la cita en la misma línea ("``` [1]"). Para
// Markdown eso no es un cierre, y el resto de la respuesta quedaría como código: la cita pasa a su
// propio párrafo.
export function separateFenceCitations(markdown: string): string {
  const lines = markdown.split("\n");
  let open: OpenFence | null = null;

  return lines
    .map((line, index) => {
      if (open !== null) {
        const match =
          FENCE_WITH_CITATION.exec(line) ??
          (index === lines.length - 1
            ? FENCE_WITH_PARTIAL_CITATION.exec(line)
            : null);
        if (match && closes(open, match[2])) {
          open = null;
          const [, indent, fence, rest] = match;
          return `${indent}${fence}\n\n${indent}${rest}`;
        }
      }
      open = fenceAfter(open, line);
      return line;
    })
    .join("\n");
}
