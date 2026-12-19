import type { AskSource } from "./events";
import type { AskError } from "./failure";
import { couldBeNoAnswer, isNoAnswer } from "./no-answer";
import type { SavedAnswer } from "./saved-examples";

export type AskPhase =
  | "idle"
  | "searching"
  | "generating"
  | "writing"
  | "complete"
  | "not_found"
  | "failed";

export type AskState = {
  phase: AskPhase;
  id: number;
  question: string;
  text: string;
  sources: AskSource[] | null;
  doneReceived: boolean;
  startedAt: number;
  finishedAt: number | null;
  notFound: boolean;
  error: AskError | null;
  retrievalMs: number | null;
  savedAt: string | null;
};

export type SavedDisplay = Pick<SavedAnswer, "text" | "sources" | "savedAt">;

export type AskAction =
  | { type: "submit"; question: string; now: number }
  | { type: "sources"; sources: AskSource[] }
  | { type: "delta"; text: string }
  | { type: "done"; llmCalled: boolean; retrievalMs: number }
  | { type: "revealed"; now: number }
  | { type: "saved"; answer: SavedDisplay; now: number }
  | { type: "fail"; now: number; error: AskError };

export const initialAskState: AskState = {
  phase: "idle",
  id: 0,
  question: "",
  text: "",
  sources: null,
  doneReceived: false,
  startedAt: 0,
  finishedAt: null,
  notFound: false,
  error: null,
  retrievalMs: null,
  savedAt: null,
};

export function isBusy(state: AskState): boolean {
  return (
    state.phase === "searching" ||
    state.phase === "generating" ||
    state.phase === "writing"
  );
}

export function completedSeconds(state: AskState): number {
  if (state.finishedAt === null) return 1;
  return Math.max(1, Math.round((state.finishedAt - state.startedAt) / 1000));
}

export function visibleText(state: AskState): string {
  if (state.notFound) return "";
  if (state.doneReceived) return state.text;
  return couldBeNoAnswer(state.text) ? "" : state.text;
}

export function shownSources(state: AskState): AskSource[] {
  if (!state.sources) return [];
  if (
    state.phase === "complete" ||
    (state.phase === "failed" && visibleText(state) !== "")
  ) {
    return state.sources;
  }
  return [];
}

export function askReducer(state: AskState, action: AskAction): AskState {
  switch (action.type) {
    case "submit":
      return {
        phase: "searching",
        id: state.id + 1,
        question: action.question,
        text: "",
        sources: null,
        doneReceived: false,
        startedAt: action.now,
        finishedAt: null,
        notFound: false,
        error: null,
        retrievalMs: null,
        savedAt: null,
      };
    case "sources":
      if (state.phase !== "searching") return state;
      return { ...state, phase: "generating", sources: action.sources };
    case "delta":
      if (!isBusy(state)) return state;
      return {
        ...state,
        phase: "writing",
        text: state.text + action.text,
      };
    case "done":
      if (!isBusy(state)) return state;
      return {
        ...state,
        doneReceived: true,
        notFound: !action.llmCalled || isNoAnswer(state.text),
        retrievalMs: action.retrievalMs,
      };
    case "revealed":
      if (!state.doneReceived || !isBusy(state)) return state;
      return {
        ...state,
        phase: state.notFound ? "not_found" : "complete",
        finishedAt: action.now,
      };
    case "saved":
      if (state.phase !== "searching") return state;
      return {
        ...state,
        phase: "complete",
        text: action.answer.text,
        sources: action.answer.sources,
        doneReceived: true,
        finishedAt: action.now,
        savedAt: action.answer.savedAt,
      };
    case "fail":
      if (!isBusy(state)) return state;
      return {
        ...state,
        phase: "failed",
        finishedAt: action.now,
        error: action.error,
      };
  }
}
