"use client";

import { useId } from "react";
import { History, X } from "lucide-react";

import { useLanguage } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { questionKey } from "@/lib/ask/history";
import { formatSavedDate } from "@/lib/ask/saved-date";

import { useHistory } from "./history-provider";

export function HistoryPanel() {
  const { lang, dict } = useLanguage();
  const history = useHistory();
  const listId = useId();
  if (!history) return null;

  const { open, busy, entries, setOpen, selectEntry, onOpenChangeComplete } =
    history;
  const texts = dict.history;

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground transition-colors duration-[var(--duration-fast)] hover:text-foreground"
          />
        }
      >
        <History aria-hidden="true" />
        <span className="sr-only">{texts.title}</span>
      </SheetTrigger>

      <SheetContent side="right" showCloseButton={false}>
        <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-4 py-3">
          <SheetTitle className="text-base font-semibold text-foreground">
            {texts.title}
          </SheetTitle>
          <SheetClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 text-muted-foreground transition-colors duration-[var(--duration-fast)] hover:text-foreground"
              />
            }
          >
            <X aria-hidden="true" />
            <span className="sr-only">{texts.close}</span>
          </SheetClose>
        </SheetHeader>

        {busy && entries.length > 0 && (
          <p
            data-testid="history-busy"
            className="border-b border-border px-4 py-2.5 text-sm leading-[1.4] text-muted-foreground"
          >
            {texts.busy}
          </p>
        )}

        <div className="flex-1 overflow-y-auto">
          {entries.length === 0 ? (
            <p
              data-testid="history-empty"
              className="px-4 py-4 text-sm leading-[1.4] text-muted-foreground"
            >
              {texts.empty}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {entries.map((entry, index) => {
                const questionId = `${listId}-q-${index}`;
                const dateId = `${listId}-d-${index}`;
                return (
                  <li
                    key={questionKey(entry.question)}
                    data-testid="history-entry"
                    className="flex items-start"
                  >
                    <button
                      type="button"
                      disabled={busy}
                      aria-labelledby={questionId}
                      aria-describedby={dateId}
                      onClick={() => selectEntry(entry)}
                      className="min-w-0 flex-1 cursor-pointer px-4 py-3 text-left transition-colors duration-[var(--duration-fast)] hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                    >
                      <span
                        id={questionId}
                        className="line-clamp-2 text-base leading-[1.4] text-foreground"
                      >
                        {entry.question}
                      </span>
                      <span
                        id={dateId}
                        data-testid="history-date"
                        className="mt-1 block text-sm leading-[1.4] text-muted-foreground"
                      >
                        {formatSavedDate(entry.savedAt, lang)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <SheetFooter className="border-t border-border px-4 py-3">
          <p
            data-testid="history-note"
            className="text-sm leading-[1.4] text-muted-foreground"
          >
            {texts.note}
          </p>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
