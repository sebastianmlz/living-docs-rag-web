"use client";

import {
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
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
  "label" | "placeholder" | "submit" | "stop"
>;

type ComposerProps = {
  texts: ComposerTexts;
  busy: boolean;
  onSubmit: (question: string) => void;
  /** Con valor, "Detener" ocupa el lugar de "Preguntar". */
  onStop?: () => void;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  /** Al cambiar vacía la caja; `undefined` significa no vaciar la caja. */
  clearId?: number;
  /** Pregunta que vuelve a la caja cuando su respuesta falla o se detiene; `id` evita reponerla dos veces. */
  restore?: { id: number; text: string } | null;
  /** Pregunta que llega desde un enlace compartido; `id` permite aplicar el mismo texto otra vez. */
  shared?: { id: number; text: string } | null;
  /** Si es `true`, enfoca la caja con el cursor al final al aplicar `shared`. */
  focusShared?: boolean;
  className?: string;
};

export function Composer({
  texts,
  busy,
  onSubmit,
  onStop,
  textareaRef,
  clearId,
  restore,
  shared,
  focusShared = false,
  className,
}: ComposerProps) {
  const [value, setValue] = useState("");
  const [clearedId, setClearedId] = useState(clearId);
  const [restoredId, setRestoredId] = useState<number | null>(null);
  const [sharedId, setSharedId] = useState<number | null>(null);
  if (clearId !== undefined && clearId !== clearedId) {
    // Reintentar también inicia un envío, sin pasar por el formulario.
    setClearedId(clearId);
    setValue("");
  }
  if (restore && restore.id !== restoredId) {
    // Ajuste durante el render (no en un efecto): repone la pregunta una sola vez por respuesta.
    setRestoredId(restore.id);
    setValue(restore.text);
  }
  if (shared && shared.id !== sharedId) {
    setSharedId(shared.id);
    setValue(shared.text);
  }
  const ownRef = useRef<HTMLTextAreaElement | null>(null);
  const ref = textareaRef ?? ownRef;
  const focusedSharedIdRef = useRef<number | null>(null);
  const submittable = canSubmit(value);

  // Lo escrito antes de que React hidrate queda en la caja pero no en el estado:
  // se toma al montar para que el botón y Enter funcionen sin otra tecla.
  useEffect(() => {
    const typed = ref.current?.value;
    if (typed) setValue(typed);
  }, [ref]);

  useLayoutEffect(() => {
    if (!shared || focusedSharedIdRef.current === shared.id) return;
    focusedSharedIdRef.current = shared.id;
    if (!focusShared) return;
    const el = ref.current;
    if (!el || el.disabled) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, [shared, focusShared, ref]);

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
    if (event.repeat) return;
    submitCurrent();
  }

  function handleStopClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail > 1) return;
    onStop?.();
  }

  function handleSubmitClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail > 1) {
      event.preventDefault();
    }
  }

  function handleButtonMouseDown(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail > 1) {
      event.preventDefault();
    }
  }

  function handleButtonKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
    }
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
      <div className="grid shrink-0">
        {/* Reserva el ancho del botón inactivo para que la caja no cambie de tamaño al alternarlos. */}
        <span
          aria-hidden="true"
          className="pointer-events-none invisible col-start-1 row-start-1 inline-flex h-11 items-center justify-center border border-transparent px-4 text-sm font-medium whitespace-nowrap select-none"
        >
          {onStop ? texts.submit : texts.stop}
        </span>
        {onStop ? (
          <Button
            key="stop"
            type="button"
            variant="outline"
            onMouseDown={handleButtonMouseDown}
            onClick={handleStopClick}
            onKeyDown={handleButtonKeyDown}
            className="col-start-1 row-start-1 h-11 w-full rounded-lg px-4 text-sm font-medium text-foreground"
          >
            <SwapText text={texts.stop} />
          </Button>
        ) : (
          <Button
            key="submit"
            type="submit"
            disabled={busy || !submittable}
            onMouseDown={handleButtonMouseDown}
            onClick={handleSubmitClick}
            onKeyDown={handleButtonKeyDown}
            className="col-start-1 row-start-1 h-11 w-full rounded-lg px-4 text-sm font-medium"
          >
            <SwapText text={texts.submit} />
          </Button>
        )}
      </div>
    </form>
  );
}
