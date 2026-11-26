# Implementation plan

## Stack (decided)

| Area | Choice |
| --- | --- |
| Language | Node 20+ with TypeScript |
| Slack | Bolt for JS in Socket Mode |
| Teams | Teams SDK for TypeScript (`@microsoft/teams.apps`), tested in DevTools and Agents Playground |
| Storage | SQLite file on a Docker volume |
| Tests | Vitest; core tested with fake adapters |
| Packaging | One `docker-compose.yml`: Flagsmith (API, Postgres, task processor), our bot, demo app |

## Code standards (decided)

- Clean, readable code first; clever code never.
- One responsibility per file. A file that does two things becomes two files.
- Core has no SDK imports; adapters hold no business rules.
- Comments are one line, written for a human, and say why, not what.
- Small functions with names that say what they do.
- No secrets in the repo; everything sensitive comes from `.env`.

## Repo layout (target)

```
togglewars/
  docs/                 project documentation
  src/
    core/               parser, commands, permissions, approvals, audit (no SDKs)
    ports/              interfaces only
    adapters/
      flagsmith/        Admin API client, webhook receiver
      slack/            Bolt app, Block Kit renderer
      teams/            Teams SDK app, Adaptive Card renderer
      storage/          SQLite
    app.ts              wires adapters to core
  demo-app/             one page that reads one flag
  scripts/seed          demo project, environments, flags
  slack-manifest.yml
  docker-compose.yml
  .env.example
```

## Open decisions (settle Nov 26 morning, before splitting up)

- [ ] Core contract: shape of a command coming in (who, where, command, args) and a neutral message going out (title, fields, buttons, tone)
- [ ] Port method names for FlagsPort, StorePort, ChatPort, EventsPort
- [ ] Approval expiry (proposal: 30 minutes)
- [ ] Final project name

## Flagsmith side first

Build and test this before any chat code. Confirm each call in Swagger at `http://localhost:8000/api/v1/docs/`.

Admin API routes found in Flagsmith's source (`api/api/urls/v1.py`, `projects/urls.py`, `environments/urls.py`):

| Need | Call |
| --- | --- |
| List projects | `GET /api/v1/projects/` |
| List environments of a project | `GET /api/v1/environments/?project=<project id>` |
| List or search flags | `GET /api/v1/projects/<project id>/features/` (check the `search` filter in Swagger) |
| A flag's state in one environment | `GET /api/v1/environments/<env key>/featurestates/?feature=<feature id>` |
| Turn a flag on or off | `PATCH /api/v1/environments/<env key>/featurestates/<feature state id>/` with `enabled` |
| Register our webhook | `/api/v1/environments/<env key>/webhooks/` |

- Every call sends `Authorization: Api-Key <organisation key>`.
- Flagsmith's newer "future" endpoints (`environments/<key>/features/<id>/`) are marked experimental in its source. Use the stable `featurestates` route.
- Check whether feature versioning is on for the environment; if it is, direct feature state edits may behave differently.
- Environments are found through the Admin API and referred to by name in chat (`dev`, `prod`); config only marks which one is production.

## Day plan (Karachi time)

| Day | Shees | Partner | Checkpoint |
| --- | --- | --- | --- |
| Nov 26 | Contract, repo, compose, Flagsmith adapter, `status` and `search` in core, tests | Slack app from manifest, Socket Mode, Block Kit renderer | `/flag status` works in Slack |
| Nov 27 | Approvals, permissions, audit, SQLite, webhook receiver | Buttons, approval updates, kill switch, demo app | Incident story works in Slack |
| Nov 28 | Seed script, tests, hardening | Teams adapter: all v1 commands, notifications | Same story in Teams (local) |
| Nov 29 | Clean-machine test, fixes, optional deploy | README, GIF, video | Submitted by 6 PM |

Cut order if late: subscribe, then search, then seed script. Never approvals or the kill switch.

## Definition of done

- A stranger gets `/flag status` working within 15 minutes using only the README.
- Core tests pass with no Slack, Teams or Flagsmith running.
- Production can't be turned on without a second person.
- No secret in the repo.
