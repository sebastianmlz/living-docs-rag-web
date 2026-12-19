import { SwapText } from "@/components/i18n/swap-text";
import { formatSavedDate } from "@/lib/ask/saved-date";
import { fill } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

export function savedNoteText(
  savedAt: string,
  lang: Locale,
  template: string,
): string {
  return fill(template, { date: formatSavedDate(savedAt, lang) });
}

type SavedNoteProps = {
  text: string;
};

export function SavedNote({ text }: SavedNoteProps) {
  return (
    <p
      data-testid="saved-note"
      className="mt-4 text-sm leading-[1.4] text-muted-foreground"
    >
      <SwapText text={text} />
    </p>
  );
}
