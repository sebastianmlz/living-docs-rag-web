import { type ReactNode, ViewTransition } from "react";

export type LangSwapName =
  | "lang-header"
  | "lang-welcome-title"
  | "lang-welcome-text"
  | "lang-footer";

const swap = { "lang-switch": "lang-swap", default: "none" } as const;

type LangSwapProps = {
  name: LangSwapName;
  children: ReactNode;
};

export function LangSwap({ name, children }: LangSwapProps) {
  return (
    <ViewTransition
      name={name}
      share={swap}
      update={swap}
      enter={swap}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
