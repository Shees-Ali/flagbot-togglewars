# AGENTS.md

Guide for AI coding agents (Claude Code, Codex, Cursor and others) working in this repo.

## Project

Flagbot: an open-source Slack and Microsoft Teams integration for **self-hosted Flagsmith**. People check, search, approve and switch off feature flags from chat.

- Hackathon: ToggleWars (WeMakeDevs x Flagsmith), Track 03 (Build on Open Source Flagsmith).
- Deadline: Nov 29, 7:30 PM Karachi time (8:00 PM IST). Late submissions are not accepted.
- Team of two: Shees and partner. The original split is in `docs/05-implementation-plan.md`; the work was later shared, so check its "Status on Nov 29" for what's done and left.

## Read first

| Need                                                    | File                             |
| ------------------------------------------------------- | -------------------------------- |
| Scope and risks                                         | `docs/01-plan.md`                |
| Architecture, commands, approval flow                   | `docs/03-design.md`              |
| Stack, standards, layout, Flagsmith API calls, day plan | `docs/05-implementation-plan.md` |
| Teams specifics, Playground start scripts               | `docs/06-teams-setup.md`         |
| Demo, packaging, new user journey                       | `docs/04-demo-and-packaging.md`  |
| Facts with sources                                      | `docs/02-research.md`            |

If code and docs disagree, ask before changing either. Update the docs when a decision changes.

## Stack

- Node 22.13+, TypeScript (strict)
- Slack: Bolt for JS in **Socket Mode** (no public URL)
- Teams: Teams SDK for TypeScript (`@microsoft/teams.apps`), tested locally in Microsoft 365 Agents Playground (`TEAMS_LOCAL=true`; DevTools is deprecated)
- Storage: SQLite through Node's built-in `node:sqlite` (file on a Docker volume)
- Tests: Vitest
- Packaging: one `docker-compose.yml` with Flagsmith, the bot and a demo app

- Dev tools: tsx (dev runner), ESLint with typescript-eslint, Prettier, dotenv

## Commands

| Command                           | Does                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm install`                     | Install dependencies                                                                                    |
| `npm run dev`                     | Run the bot with reload (reads `.env`)                                                                  |
| `npm test`                        | Run the Vitest suite once                                                                               |
| `npm run test:live`               | Run the read-only Flagsmith adapter test against the Flagsmith in `.env`                                |
| `npm run typecheck`               | Type-check without building                                                                             |
| `npm run lint`                    | ESLint; blocks SDK and adapter imports in `src/core` and `src/ports`, and adapters importing each other |
| `npm run format`                  | Format everything with Prettier                                                                         |
| `npm run build`                   | Compile to `dist/`                                                                                      |
| `npm start`                       | Run the built bot                                                                                       |
| `npm run demo`                    | Run the demo shop without Docker (reads `.env`)                                                         |
| `docker compose up -d`            | Run Flagsmith, the bot and the demo shop together                                                       |
| `scripts/start-local.ps1` / `.sh` | Agents Playground path: Flagsmith in Docker, the bot on this machine, then the Playground               |

## Architecture rules (ports and adapters)

- `src/core/` holds every rule (parser, commands, permissions, approvals, audit). It imports **no SDKs** and no adapter code.
- `src/ports/` holds interfaces only.
- `src/adapters/<name>/` implements one port each: `flagsmith`, `slack`, `teams`, `storage`. Adapters hold **no business rules**.
- `src/app.ts` is the only place that wires adapters to the core.
- The core returns a neutral message; only chat adapters know Block Kit or Adaptive Cards.
- Slack and Teams pass raw command text to the same core parser.
- The core contract (command in, message out, port methods) is decided in `docs/05-implementation-plan.md` and lives in `src/core/types/` and `src/ports/`. Changing it is a joint decision; propose it for review.

## Code standards

- Clean, readable code; no clever tricks.
- **One responsibility per file.** If a file does two things, split it.
- Small functions with names that say what they do.
- Comments: **one line**, written for a human, saying why rather than what. No comment blocks restating the code.
- No `any` unless unavoidable, and then with a one-line reason.
- Core logic gets unit tests with fake adapters; tests must pass without Slack, Teams or Flagsmith running.

## Flagsmith rules

- Use only Flagsmith's public APIs; never change Flagsmith's own code.
- Admin API with header `Authorization: Api-Key <organisation key>`; the base URL comes from config so any self-hosted instance works.
- Use the stable `featurestates` routes, not the experimental "future" endpoints. Routes are listed in `docs/05-implementation-plan.md`.
- Re-read flag state from the API before every change; webhooks are not retried, so they only drive notifications.
- Verify webhook signatures (`X-Flagsmith-Signature`, HMAC-SHA256 of the raw body).
- Local Flagsmith for development runs at `http://localhost:8000` (Swagger at `/api/v1/docs/`), started from `../flagsmith-practice`.

## Safety rules for the product

- Turning a flag on in production always needs approval from a different person on the approvers list.
- Turning a flag off is always allowed immediately, with a required reason.
- Every change writes an audit entry: who, approver, before, after, time.

## Secrets

- Never commit secrets. Everything sensitive lives in `.env`; `.env.example` lists keys with a one-line note on where to find each.
- Never print tokens or keys in logs.
- Don't read or copy `../flagsmith-practice/.env`.

## Writing style (docs, comments, commit messages)

- Plain, short sentences.
- **Never use em-dashes.** Use commas, colons, full stops or brackets instead.

## Working agreements

- Ask before adding a dependency that isn't in the stack above.
- Keep changes small and focused; one concern per commit.
- Commit messages: imperative, one line, e.g. `Add Flagsmith feature state client`.
- Don't scaffold or create files outside the target layout without asking.
