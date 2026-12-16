# living-docs-rag-web

Web frontend for [living-docs-rag-api](https://github.com/sebastianmlz/living-docs-rag-api): ask the FastAPI documentation a question and get a streamed answer that cites the exact sections it came from.

> **Status:** the foundation is in place (app skeleton, tests, CI and the agent workflow). Features are next.

## How it is built

Spec-driven development with agents from two providers, so no one reviews their own work:

| Role | Model | Does |
| --- | --- | --- |
| Planner | Claude Opus | Interviews me and writes the spec: `requirements.md`, `design.md`, `tasks.md` |
| Tester | Claude Sonnet | Writes failing tests from the acceptance criteria |
| Implementer | Gemini (Neon, Carbon on escalation) | Writes the code until the tests pass |
| Evaluator | Claude Opus | Approves or rejects the diff against the spec |

I approve the spec and the design before any code is written; every task goes tester → implementer → evaluator, with at most two rejections before a human steps in. Orca coordinates the handoffs. The full workflow (in Spanish) is in [docs/sdd.md](docs/sdd.md), and the rules every agent reads are in [AGENTS.md](AGENTS.md).

| Piece | Where |
| --- | --- |
| Shared rules and conventions | `AGENTS.md`, `CLAUDE.md` |
| Claude Code agents, skills, hooks and MCPs | `.claude/`, `.mcp.json` |
| Antigravity implementer agent, its MCPs and skills | `.agents/` |
| Specs, one folder per feature | `specs/` |

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, zod, Vitest, Playwright and pnpm. API types are generated from a checked-in copy of the backend's OpenAPI spec, so CI never depends on the live API.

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

Copy `.env.example` to `.env.local`. It points `NEXT_PUBLIC_API_URL` at production (`https://living-docs-rag-api.onrender.com`); use `http://127.0.0.1:8000` for a local backend.

Setting up a new machine, agents included: [docs/setup.md](docs/setup.md) (Spanish).

## Credits

Selected UI components are adapted from [RareUI](https://rareui.com).
