import { SITE_NAME } from "../locales";

import type { Dictionary } from "./es";

export const en = {
  meta: {
    title: `${SITE_NAME}: ask the FastAPI docs`,
    description:
      "Ask questions about the FastAPI documentation and get answers that cite their sources.",
  },
  header: {
    languageNav: "Language",
  },
  theme: {
    toDark: "Switch to dark mode",
    toLight: "Switch to light mode",
  },
  welcome: {
    logoLabel: "FastAPI logo",
    title: "What do you want to know about FastAPI?",
    subtitle:
      "Answers come from the official documentation and cite their sources.",
  },
  footer: {
    apiUnavailable: "unavailable",
    disclaimer: "Independent project, not affiliated with FastAPI.",
  },
} as const satisfies Dictionary;
