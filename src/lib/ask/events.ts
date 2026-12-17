import { z } from "zod";

import { AskFailure } from "./client";

// Esquemas no estrictos (comportamiento por defecto de `z.object`):
// aceptan claves extra para que un campo nuevo del backend no rompa el cliente.
const sourceSchema = z.object({
  id: z.number().int(),
  section: z.string(),
  url: z.string(),
  path: z.string(),
});

export const sourcesSchema = z.array(sourceSchema);

const deltaSchema = z.object({
  text: z.string(),
});

export const doneSchema = z.object({
  retrieval_ms: z.number(),
  llm_called: z.boolean(),
  model: z.string().optional(),
  first_token_ms: z.number().nullable().optional(),
  total_ms: z.number().optional(),
  input_tokens: z.number().nullable().optional(),
  output_tokens: z.number().nullable().optional(),
});

const errorSchema = z.object({
  code: z.string(),
  message: z.string(),
});

export type AskSource = z.infer<typeof sourceSchema>;

export type AskEvent =
  | { type: "sources"; data: z.infer<typeof sourcesSchema> }
  | { type: "delta"; data: z.infer<typeof deltaSchema> }
  | { type: "done"; data: z.infer<typeof doneSchema> }
  | { type: "error"; data: z.infer<typeof errorSchema> };

export type RawAskEvent = {
  event?: string;
  data: string;
};

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch (cause) {
    throw new AskFailure({ kind: "invalid_event", cause });
  }
}

function validate<T>(schema: z.ZodType<T>, raw: string): T {
  const result = schema.safeParse(parseJson(raw));
  if (!result.success) {
    throw new AskFailure({ kind: "invalid_event", cause: result.error });
  }
  return result.data;
}

// Valida un evento SSE de POST /ask. Ignora nombres desconocidos o ausentes
// devolviendo `null`, y lanza `AskFailure("invalid_event")` si un evento
// conocido trae JSON inválido o que no cumple su esquema.
export function parseAskEvent({ event, data }: RawAskEvent): AskEvent | null {
  switch (event) {
    case "sources":
      return { type: "sources", data: validate(sourcesSchema, data) };
    case "delta":
      return { type: "delta", data: validate(deltaSchema, data) };
    case "done":
      return { type: "done", data: validate(doneSchema, data) };
    case "error":
      return { type: "error", data: validate(errorSchema, data) };
    default:
      return null;
  }
}
