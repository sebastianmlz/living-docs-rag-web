import {
  EventSourceParserStream,
  type EventSourceMessage,
} from "eventsource-parser/stream";

import { type AskEvent, parseAskEvent } from "./events";

export type AskFailureKind =
  | "network"
  | "http"
  | "invalid_event"
  | "api_error"
  | "incomplete";

export type AskFailureOptions = {
  kind: AskFailureKind;
  status?: number;
  code?: string;
  retryAfter?: number;
  cause?: unknown;
};

export class AskFailure extends Error {
  readonly kind: AskFailureKind;
  readonly status?: number;
  readonly code?: string;
  readonly retryAfter?: number;

  constructor({ kind, status, code, retryAfter, cause }: AskFailureOptions) {
    super(`Ask failure: ${kind}`, cause !== undefined ? { cause } : undefined);
    this.name = "AskFailure";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export function parseRetryAfter(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) ? seconds : null;
}

export type AskStreamEvent = Extract<
  AskEvent,
  { type: "sources" | "delta" | "done" }
>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function extractErrorCode(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    if (!isRecord(body) || !isRecord(body.detail)) return undefined;
    return typeof body.detail.code === "string" ? body.detail.code : undefined;
  } catch {
    return undefined;
  }
}

async function readNext(
  reader: ReadableStreamDefaultReader<EventSourceMessage>,
  signal?: AbortSignal,
): Promise<ReadableStreamReadResult<EventSourceMessage> | null> {
  try {
    return await reader.read();
  } catch (cause) {
    if (signal?.aborted) return null;
    throw new AskFailure({ kind: "incomplete", cause });
  }
}

// Envía POST /ask y entrega en streaming los eventos `sources`, `delta` y `done`.
// Si la señal se cancela termina sin lanzar; ante otra falla lanza `AskFailure`.
export async function* streamAsk(
  question: string,
  signal?: AbortSignal,
): AsyncGenerator<AskStreamEvent> {
  if (signal?.aborted) return;

  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!baseUrl) throw new AskFailure({ kind: "network" });

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
      signal,
    });
  } catch (cause) {
    if (signal?.aborted) return;
    throw new AskFailure({ kind: "network", cause });
  }

  if (signal?.aborted) return;

  if (!response.ok) {
    const code = await extractErrorCode(response);
    if (signal?.aborted) return;
    const retryAfter =
      parseRetryAfter(response.headers.get("Retry-After")) ?? undefined;
    throw new AskFailure({
      kind: "http",
      status: response.status,
      code,
      retryAfter,
    });
  }
  if (!response.body) throw new AskFailure({ kind: "incomplete" });

  const reader = response.body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream())
    .getReader();

  try {
    while (true) {
      if (signal?.aborted) return;
      const chunk = await readNext(reader, signal);
      if (signal?.aborted || chunk === null) return;
      if (chunk.done) throw new AskFailure({ kind: "incomplete" });

      const event = parseAskEvent(chunk.value);
      if (event === null) continue;
      if (event.type === "error") {
        throw new AskFailure({ kind: "api_error", code: event.data.code });
      }

      yield event;
      if (event.type === "done") return;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
