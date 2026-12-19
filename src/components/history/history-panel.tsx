"use client";

import { useEffect, useId, useRef, useState } from "react";
import { History, Trash2, X } from "lucide-react";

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
import { type HistoryEntry, questionKey } from "@/lib/ask/history";
import { formatSavedDate } from "@/lib/ask/saved-date";
import { fill } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";

import { useHistory } from "./history-provider";

const ICON_BUTTON_CLASS =
  "size-9 text-muted-foreground transition-colors duration-[var(--duration-fast)] hover:text-foreground";

type PendingFocus =
  | { kind: "close" }
  | { kind: "clear" }
  | { kind: "cancel" }
  | { kind: "remove"; key: string };

export function HistoryPanel() {
  const { lang, dict } = useLanguage();
  const history = useHistory();
  const listId = useId();
  const confirmId = useId();
  const [confirmingClear, setConfirmingClear] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const removeButtonsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const pendingFocusRef = useRef<PendingFocus | null>(null);

  const entries = history?.entries;

  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = null;

    const element =
      target.kind === "close"
        ? closeButtonRef.current
        : target.kind === "clear"
          ? clearButtonRef.current
          : target.kind === "cancel"
            ? cancelButtonRef.current
            : (removeButtonsRef.current.get(target.key) ??
              closeButtonRef.current);
    element?.focus();
  }, [entries, confirmingClear]);

  if (!history) return null;

  const {
    open,
    busy,
    setOpen,
    selectEntry,
    removeEntry,
    clearEntries,
    onOpenChangeComplete,
  } = history;
  const list = history.entries;
  const texts = dict.history;

  const handleOpenChange = (nextOpen: boolean) => {
    setConfirmingClear(false);
    pendingFocusRef.current = null;
    setOpen(nextOpen);
  };

  const handleSelectEntry = (entry: HistoryEntry) => {
    setConfirmingClear(false);
    pendingFocusRef.current = null;
    selectEntry(entry);
  };

  const handleRemoveEntry = (question: string, index: number) => {
    const next = removeEntry(question);
    if (next === null) return;

    if (next.length === 0) {
      setConfirmingClear(false);
      pendingFocusRef.current = { kind: "close" };
      return;
    }

    const nextEntry = next[Math.min(index, next.length - 1)];
    pendingFocusRef.current = {
      kind: "remove",
      key: questionKey(nextEntry.question),
    };
  };

  const handleRequestClear = () => {
    pendingFocusRef.current = { kind: "cancel" };
    setConfirmingClear(true);
  };

  const handleCancelClear = () => {
    pendingFocusRef.current = { kind: "clear" };
    setConfirmingClear(false);
  };

  const handleConfirmClear = () => {
    const cleared = clearEntries();
    pendingFocusRef.current = { kind: cleared ? "close" : "clear" };
    setConfirmingClear(false);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={ICON_BUTTON_CLASS}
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
                ref={closeButtonRef}
                type="button"
                variant="ghost"
                size="icon"
                className={ICON_BUTTON_CLASS}
              />
            }
          >
            <X aria-hidden="true" />
            <span className="sr-only">{texts.close}</span>
          </SheetClose>
        </SheetHeader>

        {busy && list.length > 0 && (
          <p
            data-testid="history-busy"
            className="border-b border-border px-4 py-2.5 text-sm leading-[1.4] text-muted-foreground"
          >
            {texts.busy}
          </p>
        )}

        <div className="flex-1 overflow-y-auto">
          {list.length === 0 ? (
            <p
              data-testid="history-empty"
              className="px-4 py-4 text-sm leading-[1.4] text-muted-foreground"
            >
              {texts.empty}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {list.map((entry, index) => {
                const key = questionKey(entry.question);
                const questionId = `${listId}-q-${index}`;
                const dateId = `${listId}-d-${index}`;
                return (
                  <li
                    key={key}
                    data-testid="history-entry"
                    className="flex items-start"
                  >
                    <button
                      type="button"
                      disabled={busy}
                      aria-labelledby={questionId}
                      aria-describedby={dateId}
                      onClick={() => handleSelectEntry(entry)}
                      className="min-w-0 flex-1 cursor-pointer py-3 pl-4 pr-2 text-left transition-colors duration-[var(--duration-fast)] hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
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
                    <Button
                      ref={(node) => {
                        if (node) {
                          removeButtonsRef.current.set(key, node);
                        } else {
                          removeButtonsRef.current.delete(key);
                        }
                      }}
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveEntry(entry.question, index)}
                      className={cn(ICON_BUTTON_CLASS, "mt-2 mr-4 shrink-0")}
                    >
                      <Trash2 aria-hidden="true" />
                      <span className="sr-only">
                        {fill(texts.remove, { question: entry.question })}
                      </span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <SheetFooter className="border-t border-border px-4 py-3">
          {confirmingClear && list.length > 0 ? (
            <div
              role="group"
              aria-labelledby={confirmId}
              data-testid="history-confirm"
              className="flex flex-col gap-2"
            >
              <p
                id={confirmId}
                className="text-sm leading-[1.4] text-foreground"
              >
                {texts.clearConfirm}
              </p>
              <div className="flex items-center justify-end gap-2">
                <Button
                  ref={cancelButtonRef}
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={handleCancelClear}
                >
                  {texts.cancel}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="lg"
                  onClick={handleConfirmClear}
                >
                  {texts.clearYes}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p
                data-testid="history-note"
                className="text-sm leading-[1.4] text-muted-foreground"
              >
                {texts.note}
              </p>
              {list.length > 0 && (
                <Button
                  ref={clearButtonRef}
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={handleRequestClear}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                >
                  {texts.clear}
                </Button>
              )}
            </div>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
