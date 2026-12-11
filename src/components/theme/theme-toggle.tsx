"use client";

import { Moon, Sun } from "lucide-react";
import type { MouseEvent } from "react";

import { Button } from "@/components/ui/button";
import { withCircularReveal } from "@/lib/theme/circular-reveal";
import { applyTheme, currentTheme, saveTheme } from "@/lib/theme/dom";
import { nextTheme } from "@/lib/theme/theme";

type ThemeToggleProps = {
  toDark: string;
  toLight: string;
};

export function ThemeToggle({ toDark, toLight }: ThemeToggleProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const origin = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    const next = nextTheme(currentTheme());

    saveTheme(next);
    withCircularReveal(origin, () => applyTheme(next));
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={handleClick}
      className="relative size-9 text-muted-foreground transition-colors duration-[var(--duration-fast)] hover:text-foreground focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
    >
      <Moon
        aria-hidden="true"
        className="scale-100 rotate-0 transition-transform duration-[var(--duration-base)] ease-[var(--ease-out)] motion-reduce:transition-none dark:scale-0 dark:-rotate-90"
      />
      <Sun
        aria-hidden="true"
        className="absolute scale-0 rotate-90 transition-transform duration-[var(--duration-base)] ease-[var(--ease-out)] motion-reduce:transition-none dark:scale-100 dark:rotate-0"
      />
      <span className="sr-only dark:hidden">{toDark}</span>
      <span className="sr-only hidden dark:inline">{toLight}</span>
    </Button>
  );
}
