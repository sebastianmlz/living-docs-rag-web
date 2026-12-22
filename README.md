# living-docs-rag-web

Ask the FastAPI documentation a question and get a streamed answer that cites the exact sections it came from. This is the web frontend; the retrieval and generation live in [living-docs-rag](https://github.com/sebastianmlz/living-docs-rag).

**Try it: [living-docs-rag-web.vercel.app](https://living-docs-rag-web.vercel.app)**

![An answer about Depends, with numbered citations in the text and the sources it came from on the right](docs/images/answer.png)

## What it does

- **Streamed answers.** The answer appears as it is written, with Markdown and highlighted code blocks. Raw HTML from the model is never rendered.
- **Stop whenever you want.** Stopping an answer, with the button or Escape, keeps what you were reading and puts the question back in the box to correct it.
- **Copy or share an answer.** Copy it as Markdown with its cited sources, or copy a link that opens the app with the question already in the box, without sending it.
- **Citations you can check.** Every claim points to a numbered source, and each source links to its section of the official docs.
- **Clear states.** "The docs don't cover this", the daily limit, a server error or a lost connection each get their own message and a way forward, instead of a generic error.
- **A first visit that doesn't look broken.** The backend scales to zero when nobody uses it, so the first request takes a few seconds. If it goes past two, the page says so, and you can type your question meanwhile. Three example questions are one click away, with real answers saved from the API, so they show up instantly even then.
- **A history of your answers.** The last 20 stay in your browser, and only there. Open one to read it again with its citations and sources, without asking again or spending the daily quota.
- **English and Spanish, light and dark,** with keyboard and screen reader support. Switching language keeps your question and its answer, even one still being written.

![The home page: a question box and three example questions](docs/images/home.png)

## Does it make things up?

Measured, not guessed. On a set of 60 questions, in English and Spanish:

- It said "not found" on all 10 questions the docs don't answer.
- In the other 50 answers, every claim was supported by the retrieved sources, and 49 covered the key points of the reference answer.

How it was measured, what was tried and discarded, and the limits of a set this small are in the [API's evaluation](https://github.com/sebastianmlz/living-docs-rag#evaluation).

## How it is built

Spec-driven development with agents from three providers, so no one reviews their own work. Each feature starts as a written spec in [`specs/`](specs/) that I approve before any code exists, and ends with its metrics: quota per agent, rejections, audit findings taken.

| Role | Model | Does |
| --- | --- | --- |
| Planner | Claude Opus | Interviews me and writes the spec: `requirements.md`, `design.md`, `tasks.md` |
| Auditor | GPT (Codex) | Reviews the spec before I approve it, and the finished branch before the PR |
| Tester | Claude Sonnet | Writes failing tests from the acceptance criteria |
| Implementer | Gemini (Neon, Carbon on escalation) | Writes the code until the tests pass |
| Evaluator | Claude Opus | Reviews the diff like a code reviewer, against the spec, and approves or rejects it |

Every task goes tester → implementer → checks → evaluator, in its own Orca worker, with at most two rejections before the implementer escalates and a third before a human steps in. One commit per task, one PR per feature. The full workflow (in Spanish) is in [docs/sdd.md](docs/sdd.md), and the rules every agent reads are in [AGENTS.md](AGENTS.md).

| Piece | Where |
| --- | --- |
| Shared rules and conventions | `AGENTS.md`, `CLAUDE.md` |
| Claude Code agents, skills, hooks and MCPs | `.claude/`, `.mcp.json` |
| Antigravity implementer agent, its hooks and skills | `.agents/` |
| Codex auditor | `.codex/` |
| Specs and metrics, one folder per feature | `specs/` |

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, zod, Vitest, Playwright and pnpm, deployed on Vercel. API types are generated from a checked-in copy of the backend's OpenAPI spec, so CI never depends on the live API. The answer arrives as server-sent events over a `POST`, read with `fetch` and `eventsource-parser` and validated event by event with zod. The browser calls the API directly, so a long answer never hits a serverless time limit.

## Development

Requires Node.js 24 (24.15 or later) and pnpm 11.

```bash
pnpm install
pnpm exec playwright install chromium
pnpm dev
```

| Command | What it does |
| --- | --- |
| `pnpm lint` / `pnpm typecheck` | ESLint / TypeScript |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:e2e` | End-to-end tests (Playwright) against a production build with a mocked API |
| `pnpm openapi:pull` / `pnpm openapi:types` | Refresh the OpenAPI copy / regenerate the API types |
| `pnpm examples:pull` | Populate missing saved answers in `public/examples/` from the API (`--reset` to regenerate all) |

Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_API_URL` to `https://living-docs-rag-api.vercel.app` for production, or keep `http://127.0.0.1:8000` for a local backend.

Setting up a new machine, agents included: [docs/setup.md](docs/setup.md) (Spanish).

## License

[MIT](LICENSE), for the code written for this project. Some files come from other projects and keep their own licenses: four UI components are adapted from [RareUI](https://rareui.com), which does not allow selling or redistributing them on their own. The full list is in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
