"use client";

import {
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

import { SwapText } from "@/components/i18n/swap-text";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  canSubmit,
  MAX_QUESTION,
  normalizeQuestion,
} from "@/lib/ask/question";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";

type ComposerTexts = Pick<
  Dictionary["ask"],
  "label" | "placeholder" | "submit"
>;

type ComposerProps = {
  texts: ComposerTexts;
  busy: boolean;
  onSubmit: (question: string) => void;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  /** Al cambiar vacía la caja; `undefined` significa no vaciar la caja. */
  clearId?: number;
  /** Pregunta que vuelve a la caja cuando su respuesta falla; `id` evita reponerla dos veces. */
  restore?: { id: number; text: string } | null;
  className?: string;
};

export function Composer({
  texts,
  busy,
  onSubmit,
  textareaRef,
  clearId,
  restore,
  className,
}: ComposerProps) {
  const [value, setValue] = useState("");
  const [clearedId, setClearedId] = useState(clearId);
  const [restoredId, setRestoredId] = useState<number | null>(null);
  if (clearId !== undefined && clearId !== clearedId) {
    // Reintentar también inicia un envío, sin pasar por el formulario.
    setClearedId(clearId);
    setValue("");
  }
  if (restore && restore.id !== restoredId) {
    // Ajuste durante el render (no en un efecto): repone la pregunta una sola vez por falla.
    setRestoredId(restore.id);
    setValue(restore.text);
  }
  const ownRef = useRef<HTMLTextAreaElement | null>(null);
  const ref = textareaRef ?? ownRef;
  const submittable = canSubmit(value);

  // Lo escrito antes de que React hidrate queda en la caja pero no en el estado:
  // se toma al montar para que el botón y Enter funcionen sin otra tecla.
  useEffect(() => {
    const typed = ref.current?.value;
    if (typed) setValue(typed);
  }, [ref]);

  function submitCurrent() {
    if (busy || !canSubmit(value)) return;
    onSubmit(normalizeQuestion(value));
    // La pregunta ya se ve arriba: la caja queda libre para la siguiente.
    setValue("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitCurrent();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    // Evita enviar mientras se confirma una composición IME (incluye fallback keyCode 229 para Safari).
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
      return;
    }
    event.preventDefault();
    submitCurrent();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn("flex w-full max-w-[68ch] items-end gap-2.5", className)}
    >
      <Textarea
        ref={ref}
        name="question"
        aria-label={texts.label}
        placeholder={texts.placeholder}
        maxLength={MAX_QUESTION}
        rows={1}
        enterKeyHint="send"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={handleKeyDown}
        disabled={busy}
        className="h-auto min-h-11 max-h-[calc(6lh+1rem)] flex-1 resize-none overflow-y-auto rounded-lg border-input bg-background px-3 py-2 text-base leading-[1.6] text-foreground transition-colors duration-[var(--duration-fast)] focus-visible:border-ring focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid disabled:bg-muted md:text-base dark:bg-background dark:disabled:bg-muted"
      />
      <Button
        type="submit"
        disabled={busy || !submittable}
        className="h-11 shrink-0 rounded-lg px-4 text-sm font-medium"
      >
        <SwapText text={texts.submit} />
      </Button>
    </form>
  );
}
