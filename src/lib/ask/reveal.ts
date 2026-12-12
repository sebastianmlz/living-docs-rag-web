const WORD_CHUNK_RE = /\s*\S+/g;

export function nextShown(text: string, shown: number): number {
  if (shown >= text.length) return text.length;

  const start = Math.max(0, shown);
  const pending = text.slice(start);
  const matches = Array.from(pending.matchAll(WORD_CHUNK_RE));

  if (matches.length === 0) return text.length;

  const step = Math.max(1, Math.ceil(matches.length / 10));
  const target = matches[Math.min(step, matches.length) - 1];
  return start + (target.index ?? 0) + target[0].length;
}
