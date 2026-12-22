# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **A license.** The project is under MIT. Third-party code keeps its own license, listed in `THIRD_PARTY_LICENSES.md`.

### Changed

- The "not found" notice says that the app only answers from the FastAPI docs, instead of counting the sections it reviewed.

## [1.5.0] - 2026-12-22

Answers with code no longer break, and the app is easier to move around and to share.

### Added

- **A way back to the start page.** The site name and the compact header take you there. Complete answers stay in the history.
- **A link to the source code** in the footer.
- **A preview when the site is shared,** with its title, description and an image.

### Changed

- The loading notice says the first question can take a few seconds longer, instead of up to a minute: the backend no longer runs where that was true.

### Fixed

- A code block closed with a citation on the same line no longer turns the rest of the answer into code. Answers already in the history are shown correctly too.
- Source titles with code no longer show their Markdown backticks.
- The language buttons can be activated by voice with the text they show.

## [1.4.0] - 2026-12-20

An answer can now leave the page: copy it with its sources, or share its question with a link.

### Added

- **Copying an answer.** Below a complete answer, "Copy answer" copies it as Markdown: the question as the title, the text as it arrived and the sources it cites, each with its number and a link to its section of the docs.
- **Sharing a question.** "Copy link" copies a link to the question. Opening it writes the question in the box without sending it, so whoever opens it decides whether to spend one of their daily questions. The question travels after the `#`, so it never reaches the server.

## [1.3.0] - 2026-12-20

An answer in progress can be stopped, so there is no need to wait for one you no longer want.

### Added

- **Stopping an answer.** While an answer is on its way, "Ask" becomes "Stop"; Escape does the same. The text already on screen stays, with its citations and sources and an "Answer stopped" note. The question goes back to the box, selected, ready to correct or replace. A stopped answer is not saved in the history.

### Fixed

- An answer is no longer announced as complete before its text is on screen.

## [1.2.0] - 2026-12-19

Answers are no longer lost on reload: the last ones stay in the browser, ready to read again.

### Added

- **Answer history.** Every complete answer from the API is saved in the browser, up to the last 20. The "History" button in the header lists them, and choosing one shows it at once, with its citations and sources, without calling the API or spending the daily quota. It also works when the daily limit has been reached.
- **Deleting saved answers,** one at a time or all of them after a confirmation. The history is stored only in that browser.

## [1.1.0] - 2026-12-19

A first visit now gets an answer at once, and switching language no longer loses it.

### Added

- **Saved answers for the example questions.** The three examples show a real answer saved from the API, in English and Spanish, without waiting for the backend or spending the daily quota. Each one says the date it was saved.
- **Switching language in place.** The question, the answer (even one still being written), the draft in the box and the rate limit countdown stay where they were. Only the interface texts change, rewritten word by word, or at once with reduced motion.

### Changed

- **One URL for both languages.** The app lives at `/`, in the language chosen before or the browser's preferred one. `/en` and `/es` still work: they redirect to `/` and keep that language.
- **Sources appear when the answer is finished**, one by one, so nothing unrelated shows up while it is being written. Until then the citations are not clickable, and a "not found" never lists sources.

### Removed

- The deployed API version in the footer.

### Fixed

- Links in an answer are clickable only when they point to a web page. Relative links copied from the docs used to end in a 404.
- The text no longer shifts when the scrollbar appears.
- The heading that screen readers get before an answer's footnotes is in the language of the interface.

## [1.0.0] - 2026-12-16

First complete version of the frontend, live at https://living-docs-rag-web.vercel.app.

### Added

- **Asking.** A question box sends the question to `POST /ask` and the answer streams in as it is written: server-sent events read with `fetch` and `eventsource-parser`, each one validated with zod. Answers render as Markdown with highlighted code blocks and a copy button; raw HTML from the model is never rendered. One question at a time, and a failure keeps whatever had already arrived.
- **Sources and citations.** The sources used for an answer are listed beside it, each linking to its section of the FastAPI docs. Every `[n]` in the text becomes a citation that points to its source.
- **Response states.** "Not found in the docs", the daily limit, an exhausted model quota, a server error and a lost connection each get their own message and a next step, such as retrying with the question still in the box.
- **First visit.** While the free-plan backend wakes up, the page says so and you can type meanwhile. Three example questions send with one click, and a discreet metric under each answer shows how long the search took.
- **Interface.** English and Spanish (`/en`, `/es`), light and dark themes, keyboard and screen reader support, reduced motion respected, and the deployed API version in the footer.
- **Engineering.** API types generated from a checked-in OpenAPI copy, unit tests with Vitest, end-to-end tests with Playwright against a production build and a mocked API, and CI that blocks merges to `main` unless both pass. Every merge deploys to Vercel; every PR gets a preview.
- **Workflow.** Six features built with spec-driven development and agents from three providers; each spec, its tasks and its metrics are in `specs/`.

[Unreleased]: https://github.com/sebastianmlz/living-docs-rag-web/compare/v1.5.0...HEAD
[1.5.0]: https://github.com/sebastianmlz/living-docs-rag-web/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/sebastianmlz/living-docs-rag-web/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/sebastianmlz/living-docs-rag-web/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/sebastianmlz/living-docs-rag-web/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/sebastianmlz/living-docs-rag-web/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/sebastianmlz/living-docs-rag-web/releases/tag/v1.0.0
