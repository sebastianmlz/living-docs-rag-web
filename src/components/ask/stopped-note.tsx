import { SwapText } from "@/components/i18n/swap-text";
import { cn } from "@/lib/utils";

type StoppedNoteProps = {
  text: string;
  className?: string;
};

export function StoppedNote({ text, className }: StoppedNoteProps) {
  return (
    <p
      data-testid="stopped-note"
      className={cn("text-sm leading-[1.4] text-muted-foreground", className)}
    >
      <SwapText text={text} />
    </p>
  );
}
