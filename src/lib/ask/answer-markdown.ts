import { safeUrl, splitSection } from "./citations";
import type { AskSource } from "./events";

const MARKDOWN_HEADING_SPECIAL = /[\\`*_[\]<#~&]/g;
const GFM_AUTOLINK_PREFIX = /(?<![a-z0-9])(?:https?(?=:\/\/)|www(?=\.))/gi;
const LEADING_BLANK_LINES = /^(?:[ \t]*\r?\n)+/;
const FENCE_OPEN = /^([ \t]*)(`{3,}|~{3,})(.*)$/;

function formatQuestion(question: string): string {
  return question
    .trim()
    .replace(/\s+/g, " ")
    .replace(MARKDOWN_HEADING_SPECIAL, "\\$&")
    .replace(GFM_AUTOLINK_PREFIX, "$&\\");
}

function formatBody(text: string): string {
  return text.replace(LEADING_BLANK_LINES, "").trimEnd();
}

function closeUnclosedFence(body: string): string {
  let open: { indent: string; char: string; length: number } | null = null;

  for (const line of body.split(/\r?\n/)) {
    if (open === null) {
      const match = FENCE_OPEN.exec(line);
      if (!match) continue;
      const [, indent, fence, info] = match;
      const char = fence[0];
      if (char === "`" && info.includes("`")) continue;
      open = { indent, char, length: fence.length };
    } else {
      const trimmed = line.trim();
      if (
        trimmed.length >= open.length &&
        trimmed === open.char.repeat(trimmed.length)
      ) {
        open = null;
      }
    }
  }

  if (open === null) return body;
  return `${body}\n${open.indent}${open.char.repeat(open.length)}`;
}

function formatSource(source: AskSource): string {
  const { title, trail } = splitSection(source.section, source.path);
  const label = trail ? `${trail} › ${title}` : title;
  const url = safeUrl(source.url);
  return url
    ? `- [${source.id}] [${label}](${url})`
    : `- [${source.id}] ${label}`;
}

export function answerMarkdown({
  question,
  text,
  sources,
  cited,
  sourcesTitle,
}: {
  question: string;
  text: string;
  sources: readonly AskSource[];
  /** Ids citados en el texto; `null` si no se pudieron calcular. */
  cited: ReadonlySet<number> | null;
  sourcesTitle: string;
}): string {
  const visibleSources =
    cited === null
      ? sources
      : sources.filter((source) => cited.has(source.id));
  const rawBody = formatBody(text);
  const body =
    visibleSources.length > 0 ? closeUnclosedFence(rawBody) : rawBody;
  const sections = [`## ${formatQuestion(question)}`, body];

  if (visibleSources.length > 0) {
    sections.push(
      `### ${sourcesTitle}\n\n${visibleSources.map(formatSource).join("\n")}`,
    );
  }

  return sections.join("\n\n");
}
