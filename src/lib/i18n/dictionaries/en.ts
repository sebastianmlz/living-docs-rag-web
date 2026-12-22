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
    home: "go to the start page",
  },
  theme: {
    toDark: "Switch to dark mode",
    toLight: "Switch to light mode",
  },
  history: {
    title: "History",
    close: "Close history",
    empty:
      "Your answers will appear here, so you can read them again without asking twice.",
    note: "Saved only in this browser.",
    busy: "You can open one when the current answer finishes.",
    remove: "Delete: {question}",
    clear: "Delete all",
    clearConfirm: "Delete the whole history?",
    clearYes: "Yes, delete",
    cancel: "Cancel",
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
    stop: "Stop",
    stopped: "Answer stopped",
    waking: "Getting the search ready…",
    wakingHint: "The first question can take a few seconds longer.",
    examples: {
      label: "Ask with one click:",
      questions: [
        "How do I declare an optional query parameter?",
        "How do I share logic between endpoints with Depends?",
        "How do I run multiple Uvicorn workers?",
      ],
    },
    searching: "Searching the docs…",
    generating: "Generating the answer…",
    elapsed: "{seconds} s",
    complete: "Answer complete in {seconds} s",
    searchTime: "Search: {seconds} s",
    savedAnswer: "Saved answer from {date}",
    copyCode: "Copy code",
    copyAnswer: "Copy answer",
    copyLink: "Copy link",
    copied: "Copied",
    copyFailed: "Couldn't copy",
    footnotes: "Footnotes",
    sourcesTitle: "Sources",
    citationLabel: "Source {id}: {title}",
    uncited: "not cited",
    notifications: "Notifications",
    dismiss: "Dismiss",
    notFound: {
      title: "I couldn't find this in the docs",
      body: "The search didn't return any section of the FastAPI docs related to your question.",
      bodyReviewedOne:
        "I reviewed 1 section of the docs, but it doesn't answer your question.",
      bodyReviewedOther:
        "I reviewed {count} sections of the docs, but none of them answers your question.",
      hint: "Try rephrasing the question with more specific terms.",
    },
    retry: "Retry",
    rateLimit: {
      resetsAt: "It resets at {time} (in {remaining}).",
      hoursMinutes: "{hours} h {minutes} min",
      hours: "{hours} h",
      minutes: "{minutes} min",
      lessThanMinute: "less than 1 min",
      expired: "You can ask again now.",
    },
    failures: {
      rate_limited: {
        title: "You've reached today's question limit",
        body: "This demo has a daily question limit per visitor.",
        hint: "Come back later.",
      },
      quota_exhausted: {
        title: "The demo has used up today's questions",
        body: "The model behind the answers has a daily limit shared by all visitors, and it has been reached.",
        hint: "Come back tomorrow.",
      },
      unavailable: {
        title: "The model isn't available right now",
        body: "The server responded, but couldn't generate the answer.",
        hint: "Try again in a moment.",
      },
      network: {
        title: "Couldn't connect to the server",
        body: "The question didn't reach the server: it may be your connection, or the server may be starting up.",
        hint: "Try again in a moment.",
      },
      generic: {
        title: "The answer couldn't be completed",
        body: "Something went wrong while querying the docs: it may be the connection or the server.",
        hint: "Try again in a moment.",
      },
    },
  },
  footer: {
    disclaimer: "Independent project, not affiliated with FastAPI.",
    sourceCode: "Code on GitHub",
  },
} as const satisfies Dictionary;
