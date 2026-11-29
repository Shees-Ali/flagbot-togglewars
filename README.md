# Flagbot

An open-source Slack and Microsoft Teams integration for self-hosted Flagsmith.

Check, search, approve and switch off feature flags from chat, with a second person approving every production turn-on and an audit entry for every change.

<!-- GIF placeholder: add docs/demo.gif (status, kill switch, approval) and replace this line with ![Flagbot demo](docs/demo.gif) -->

**Demo video:** (link coming)

Built for ToggleWars (WeMakeDevs x Flagsmith), Track 03: Build on Open Source Flagsmith.

## Why

When a flag change breaks production, the team is already in Slack or Teams, but the flag lives in the Flagsmith dashboard.

Flagsmith's built-in Slack integration posts messages like "Flag state updated for feature: new_checkout". It doesn't say whether the flag is now on or off, has no buttons and no commands, and Flagsmith has no Teams integration at all.

Flagbot closes that gap:

- `/flag status checkout` shows the flag in every environment, right where the incident is being discussed.
- `/flag off checkout production "checkout errors"` is a kill switch: immediate, with a required reason, visible to the channel.
- Turning a flag **on** in production asks a different person to approve with one click.
- Flag changes made anywhere (dashboard, API, chat) are posted to subscribed channels, saying what changed: on to off, who, when.
- It runs on a private network: Slack uses Socket Mode, so no public URL is needed.

## Quick start

Goal: `/flag status` working in about 15 minutes. You need Docker, and a Slack workspace where you can create apps (or Microsoft 365 Agents Playground for Teams, no account needed).

### 1. Get it running

```sh
git clone <this repo> flagbot
cd flagbot
cp .env.example .env
docker compose up -d
```

This starts self-hosted Flagsmith (API, task processor, Postgres) on <http://localhost:8000>, Flagbot, and a demo shop on <http://localhost:3000>.

Flagbot keeps restarting until `.env` is filled in; `docker compose logs flagbot` says which key is missing. That's expected at this point.

Already run Flagsmith? Set `FLAGSMITH_API_URL` in `.env` and run only Flagbot and the demo shop: `docker compose up -d --no-deps flagbot demo-app` (then remove the `FLAGSMITH_API_URL` override from `docker-compose.yml`, which points at the bundled Flagsmith).

Ports already taken? Set `FLAGSMITH_PORT`, `TEAMS_PORT`, `FLAGBOT_WEBHOOK_PORT` or `DEMO_PORT` in `.env` to pick different ports on your machine.

### 2. Connect to Flagsmith

1. Open <http://localhost:8000>, sign up (the first user becomes the admin) and create an organisation.
2. Create a project (for example "Demo shop") with an environment called `production` (and any others, such as `Development`).
3. Create a flag called `new_checkout` (off). The demo shop also reads `holiday_banner` (value: the banner text), `discount_percent` (value: a number, such as `20`), `free_shipping`, `product_reviews` and `maintenance_mode`; create those too, or the shop marks them as missing.
4. **Organisation settings > API Keys**: create a key named `Flagbot`. Put it in `FLAGSMITH_API_KEY`. Changes made through Flagbot show the key's name as "Changed by" in Flagsmith, which is why the name matters.
5. Put the project ID (the number in the dashboard URL, `/project/<id>/...`) in `FLAGSMITH_PROJECT_ID`.
6. For the demo shop: copy the `production` environment key (**Environment settings > Keys**) into `DEMO_ENVIRONMENT_KEY`.

The key stays in `.env`; it never goes through chat.

### 3. Add Slack (optional)

1. <https://api.slack.com/apps> > **Create New App > From an app manifest**, paste [`slack-manifest.yml`](slack-manifest.yml).
2. **Basic Information > App-Level Tokens**: create a token with `connections:write`. Put it (`xapp-...`) in `SLACK_APP_TOKEN`.
3. **Install App** to your workspace, then copy the bot token (`xoxb-...`) into `SLACK_BOT_TOKEN`.

### 4. Add Teams (optional)

Try it in Agents Playground with no Microsoft account (see [Teams](#teams-and-agents-playground)), or use a real tenant that allows custom apps ([docs/06-teams-setup.md](docs/06-teams-setup.md)). Configure at least one of Slack or Teams.

### 5. Check and claim

```sh
docker compose up -d
docker compose logs flagbot
```

The log should say `Connected to Flagsmith: Development, production` and `Slack connected over Socket Mode`.

In Slack, run `/flag setup` to see the connection and the environments found, then `/flag whoami`. Add the ID it shows (for example `slack:U012ABC`) to `FLAGBOT_OPERATORS` and `FLAGBOT_APPROVERS`, add a teammate as a second approver, and restart: `docker compose up -d`.

`FLAGBOT_PRODUCTION_ENVIRONMENTS` (default `production`) names the environments that need approval.

### 6. Use it

```
/flag status new_checkout
/flag on new_checkout production
/flag off new_checkout production "checkout errors"
```

Watch the demo shop at <http://localhost:3000>. Simulated shoppers place an order every 3 seconds: while `new_checkout` is on their payments fail and **Store health** turns red, and within seconds of turning it off orders go through again. The **Behind the scenes** table shows every flag the shop reads, refreshed every 2 seconds. To run the shop without Docker, use `npm run demo` (it reads `.env`); opening `index.html` directly or through a static server like Live Server won't work, because the page needs the shop's own server.

### Flag change notifications (optional)

Flagbot posts changes made anywhere (dashboard, API or chat) to channels that ask for them.

1. Pick a long random secret and put it in `FLAGSMITH_WEBHOOK_SECRET`, then `docker compose up -d`. The log says `Listening for Flagsmith webhooks on ...`.
2. In Flagsmith, open the environment (for example `production`) > **Environment settings > Webhooks**, add `http://flagbot.internal:3979/webhooks/flagsmith` with the same secret.
3. In the channel or chat that should hear about it: `/flag subscribe new_checkout production` (or `*` for every flag).

Self-hosted Flagsmith refuses webhook URLs on private or internal addresses (SSRF protection). Our `docker-compose.yml` sets `SSRF_ALLOWED_HOSTS: flagbot.internal,host.docker.internal` on Flagsmith so it can reach Flagbot. If you run your own Flagsmith, add Flagbot's host to its `SSRF_ALLOWED_HOSTS`. Flagsmith also rejects hosts without a dot, which is why the bot has the network alias `flagbot.internal`.

## Commands

In Slack, type `/flag <command>`. In Teams, type `@Flagbot <command>` (or just the command in a personal chat).

| Command                       | Who                          | What it does                                                |
| ----------------------------- | ---------------------------- | ----------------------------------------------------------- |
| `status <flag>`               | Anyone                       | Show the flag in every environment                          |
| `search <text>`               | Anyone                       | Find up to 10 matching flags                                |
| `on <flag> <env>`             | Operators                    | Non-production: immediate. Production: approval request     |
| `off <flag> <env> <reason>`   | Operators                    | Turn a flag off right away, with a reason (the kill switch) |
| `approve <id>`                | Approvers, not the requester | Approve a production request (same as its Approve button)   |
| `reject <id>`                 | Approvers or the requester   | Reject a production request (same as its Reject button)     |
| `subscribe <flag or *> <env>` | Anyone                       | Post changes to a flag here                                 |
| `setup`                       | Anyone                       | Check the Flagsmith connection, environments and lists      |
| `whoami`                      | Anyone                       | Show your user ID for the operators and approvers lists     |
| `help`                        | Anyone                       | Show the list                                               |

Typos get a "did you mean" suggestion. Errors say what's wrong and which `.env` key or step fixes it.

## How we used Flagsmith

Flagbot uses only Flagsmith's public APIs and never changes Flagsmith's own code, so it works with any self-hosted instance.

- **Admin API** with an organisation API key (`Authorization: Api-Key <key>`). The base URL comes from `FLAGSMITH_API_URL`, so any self-hosted Flagsmith works.
  - Environments are found through the API (`/api/v1/environments/?project=<id>`); config only marks which ones are production.
  - Flags are listed and searched through `/api/v1/projects/<id>/features/`.
  - State is read and changed through the stable **featurestates** routes: `GET` and `PATCH /api/v1/environments/<env key>/featurestates/<id>/`. We avoid the endpoints marked experimental.
  - Flag state is **re-read from the API before every change** and read back after it, so chat never acts on stale data.
  - Environments using feature versioning v2 are read, but changes are refused with a pointer to the dashboard.
- **Environment webhooks** drive notifications. Every request's `X-Flagsmith-Signature` (HMAC-SHA256 of the raw body with the webhook secret) is checked before anything else. Webhooks aren't retried, so they only drive notifications, never approvals or state.
- **`SSRF_ALLOWED_HOSTS`** on self-hosted Flagsmith lets its webhooks reach Flagbot on the internal Docker network.
- **The API key's name** appears as "Changed by" in Flagsmith's history, so changes made from chat are traceable in Flagsmith too. Flagbot's own audit log records the chat user and approver.
- **Flagsmith's official docker-compose** is the base of ours: same API, task processor and Postgres services.
- **The demo shop** reads its flags from the public flags endpoint (`/api/v1/flags/` with `X-Environment-Key`), as any Flagsmith SDK does.
- **Swagger** at `/api/v1/docs/` on your Flagsmith is where we checked every route.

## Architecture

Ports and adapters. Every rule lives in the core; adapters only translate.

```
   Slack (Bolt, Socket Mode)     Teams (Teams SDK)
              \                     /
           chat adapters: raw text in, Block Kit / Adaptive Cards out
                         |
                  +-------------+
                  |    core     |   parser, commands, permissions,
                  | (no SDKs)   |   approvals, audit, notifications
                  +-------------+
                   /     |      \
     Flagsmith Admin   SQLite    Flagsmith webhooks
     API adapter       storage   receiver (HMAC check)
```

- `src/core/` holds every rule and imports no SDKs; `src/ports/` holds interfaces only.
- `src/adapters/{flagsmith,slack,teams,storage}` each implement one port. ESLint blocks SDK imports in the core and adapters importing each other.
- `src/app.ts` is the only place that wires adapters to the core.
- Slack and Teams pass raw command text to the same parser, and the core returns a neutral message that each adapter renders.
- Storage is SQLite through Node's built-in `node:sqlite` (no extra service), kept on the `flagbot-data` Docker volume.
- Core logic is unit-tested with fake adapters: `npm test` runs 238 tests with no Slack, Teams or Flagsmith running.

More: [docs/03-design.md](docs/03-design.md) and [docs/05-implementation-plan.md](docs/05-implementation-plan.md).

## Teams and Agents Playground

Try Flagbot in Teams with no Microsoft account using Microsoft 365 Agents Playground.

The Playground tells the bot to reply to `localhost`, which inside a container is the container itself, so for the Playground run Flagbot on your machine and keep Flagsmith in Docker:

```sh
npm install -g @microsoft/m365agentsplayground
npm install
docker compose up -d flagsmith flagsmith-task-processor demo-app
docker compose stop flagbot
# in .env: TEAMS_LOCAL=true, FLAGSMITH_API_URL=http://localhost:8000/api/v1
npm run dev
agentsplayground -e http://localhost:3978/api/messages -c msteams
```

Open the address the Playground prints and type `help`, `whoami` or `status new_checkout`. For webhooks in this setup, use `http://host.docker.internal:3979/webhooks/flagsmith` as the webhook URL (already allowed in our compose).

After restarting Flagbot or the Playground, send any message once before expecting notifications: the Playground's address changes every run and Flagbot keeps it in memory.

Testing a second approver, and real Teams: [docs/06-teams-setup.md](docs/06-teams-setup.md).

## Security notes

- **Approvals:** turning a flag on in production always needs a different person on `FLAGBOT_APPROVERS`. Requesters can't approve their own request; requests expire after `FLAGBOT_APPROVAL_TTL_MINUTES` (30 by default) and resolve once.
- **Kill switch:** turning a flag off is always allowed immediately for operators, with a required reason, because switching off is the safe direction.
- **Permissions list:** open-source Flagsmith has no role-based access control, so Flagbot keeps its own `FLAGBOT_OPERATORS` and `FLAGBOT_APPROVERS` lists of chat user IDs (`platform:userId`).
- **Audit log:** every change records who, approver, before, after and time, in SQLite.
- **Webhook signatures:** requests without a valid `X-Flagsmith-Signature` are refused; without `FLAGSMITH_WEBHOOK_SECRET` the receiver doesn't start at all.
- **Secrets in `.env`:** keys never go through chat and are never logged. `.env` is gitignored and excluded from the Docker image.
- **Teams local mode** (`TEAMS_LOCAL=true`) accepts unauthenticated requests, so Flagbot refuses to start with it next to real Teams credentials. Use it only on your machine.
- The bundled Flagsmith uses example secrets (`DJANGO_SECRET_KEY`, Postgres password). Change them before exposing it beyond your machine.

## Development

| Command             | Does                                     |
| ------------------- | ---------------------------------------- |
| `npm install`       | Install dependencies (Node 22.13+)       |
| `npm run dev`       | Run the bot with reload (reads `.env`)   |
| `npm test`          | Run the test suite                       |
| `npm run typecheck` | Type-check                               |
| `npm run lint`      | ESLint, including the architecture rules |
| `npm run build`     | Compile to `dist/`                       |

Contributor and agent notes: [AGENTS.md](AGENTS.md).

## How this was built

Built with help from AI coding assistants (Claude Code); all code reviewed and understood by the team.

## License

[MIT](LICENSE)
