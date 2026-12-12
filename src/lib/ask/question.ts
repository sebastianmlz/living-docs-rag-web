export const MIN_QUESTION = 3;
export const MAX_QUESTION = 1000;

export function normalizeQuestion(raw: string): string {
  return raw.trim();
}

export function canSubmit(raw: string): boolean {
  const length = normalizeQuestion(raw).length;
  return length >= MIN_QUESTION && length <= MAX_QUESTION;
}
