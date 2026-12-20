import { safeUrl, splitSection } from "./citations";
import type { AskSource } from "./events";

const MARKDOWN_HEADING_SPECIAL = /[\\`*_[\]<#~&]/g;
const LEADING_BLANK_LINES = /^(?:[ \t]*\r?\n)+/;

function formatQuestion(question: string): string {
  return question
    .trim()
    .replace(/\s+/g, " ")
    .replace(MARKDOWN_HEADING_SPECIAL, "\\$&");
}

function formatBody(text: string): string {
  return text.replace(LEADING_BLANK_LINES, "").trimEnd();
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
  const sections = [`## ${formatQuestion(question)}`, formatBody(text)];
  const visibleSources =
    cited === null
      ? sources
      : sources.filter((source) => cited.has(source.id));

  if (visibleSources.length > 0) {
    sections.push(
      `### ${sourcesTitle}\n\n${visibleSources.map(formatSource).join("\n")}`,
    );
  }

  return sections.join("\n\n");
}
