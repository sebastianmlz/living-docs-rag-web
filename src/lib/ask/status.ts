import { type AskState, isBusy } from "./state";

export type StatusPhase = "waking" | "searching" | "generating";

// Calcula la fase visible del indicador de estado; cualquier evento del stream gana a la carga.
export function statusPhase(
  state: AskState,
  visible: string,
  waking: boolean,
): StatusPhase | null {
  if (!isBusy(state) || visible !== "") return null;
  if (state.phase === "searching") return waking ? "waking" : "searching";
  return "generating";
}
