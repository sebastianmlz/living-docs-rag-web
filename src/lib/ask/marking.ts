export type MarkTarget =
  | { kind: "citation"; id: number; occurrence: number }
  | { kind: "source"; id: number };

export function sameTarget(a: MarkTarget | null, b: MarkTarget): boolean {
  if (a?.id !== b.id) return false;
  if (a.kind === "source") return b.kind === "source";
  return b.kind === "citation" && a.occurrence === b.occurrence;
}

export function isCitationMarked(
  target: MarkTarget | null,
  id: number,
  occurrence: number,
): boolean {
  return (
    target?.id === id &&
    (target.kind === "source" || target.occurrence === occurrence)
  );
}

export function isSourceMarked(
  target: MarkTarget | null,
  flashed: number | null,
  id: number,
): boolean {
  return target?.id === id || flashed === id;
}
