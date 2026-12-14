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
  compact: {
    title: "FastAPI docs search",
  },
  ask: {
    label: "Your question",
    placeholder: "Ask something about FastAPI…",
    submit: "Ask",
    searching: "Searching the docs…",
    generating: "Generating the answer…",
    elapsed: "{seconds} s",
    complete: "Answer complete in {seconds} s",
    copyCode: "Copy code",
    copied: "Copied",
    sourcesTitle: "Sources",
    citationLabel: "Source {id}: {title}",
    uncited: "not cited",
    notifications: "Notifications",
    dismiss: "Dismiss",
    errorTitle: "The answer couldn't be completed",
    errorBody:
      "Something went wrong while querying the docs: it may be the connection or the server.",
    errorHint: "Try again in a moment.",
  },
  footer: {
    apiUnavailable: "unavailable",
    disclaimer: "Independent project, not affiliated with FastAPI.",
  },
} as const satisfies Dictionary;
