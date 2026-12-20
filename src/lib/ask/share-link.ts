import { canSubmit, normalizeQuestion } from "./question";

const SHARE_HASH_PREFIX = "#q=";

// Además de lo que codifica `encodeURIComponent`, codificamos los cinco
// caracteres RFC 3986 que muchos chats dejan afuera del link al final.
function encodeQuestion(question: string): string {
  return encodeURIComponent(question).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function shareUrl(origin: string, question: string): string {
  return `${origin}/${SHARE_HASH_PREFIX}${encodeQuestion(question)}`;
}

export function isShareHash(hash: string): boolean {
  return hash.startsWith(SHARE_HASH_PREFIX);
}

export function sharedQuestion(hash: string): string | null {
  if (!isShareHash(hash)) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(hash.slice(SHARE_HASH_PREFIX.length));
  } catch {
    return null;
  }

  const question = normalizeQuestion(decoded);
  return canSubmit(question) ? question : null;
}
