# Demo and packaging

## Demo video script (about 2.5 minutes)

1. Problem (20 s): a flag change breaks production. Flagsmith's own Slack message says "Flag state updated" but not what, and you can't act on it.
2. `docker compose up`: self-hosted Flagsmith, the bot and the demo app start together. This is the bundled Flagsmith, set up from scratch through the README Quick start, as a judge would.
3. In Slack, `/flag status new_checkout`: the culprit, on in production, while the demo shop shows failing orders.
4. `/flag off new_checkout production "checkout errors"`: the demo shop recovers on screen within seconds.
5. One person requests turning it back on; a second person on `FLAGBOT_APPROVERS` approves with one click; the message updates. Recording alone needs a second Slack account, signed in from a private window or another browser.
6. Same status and approval in Teams through Agents Playground. The Playground can't reach the bot in Docker, so this part runs from `scripts/start-local.ps1` (or `.sh`): Flagsmith stays in Docker and Flagbot runs on the machine.
7. Close: works on a private network (Socket Mode), open source, one command to run.

## New user journey

Who: a team that already runs Flagsmith (or wants to try it) and uses Slack, Teams or both. Goal: `/flag status` working within 15 minutes, using only the README.

1. **Get it running.** Clone the repo and run `docker compose up`. To use a Flagsmith you already run, set its URL in `.env` and skip our Flagsmith services.
2. **Connect to Flagsmith.** In the Flagsmith dashboard, create an organisation API key and put it in `.env`. There is no "sign in with Flagsmith"; the key never goes through chat.
3. **Add Slack** (optional). Create the app from `slack-manifest.yml`, install it to the workspace, and copy the app token and bot token into `.env`.
4. **Add Teams** (optional). Try it in Agents Playground with no Microsoft account (one start script, since the Playground needs the bot outside Docker), or upload the app package to a tenant that allows custom apps.
5. **Check and claim.** Run `/flag setup` to see the connection and the environments found. Run `/flag whoami`, add your ID to the operators and approvers lists, add a second approver for production, and mark the production environment in config.
6. **Use it.** Run `/flag status <flag>`.

Rules for this journey:

- Configure at least one of steps 3 and 4; each platform is optional (see [03-design.md](03-design.md)).
- Environments are found through the Admin API; config only marks which one is production.
- Self-hosted Flagsmith is the main path. Flagsmith SaaS should work by setting the base URL to its API; the README says so once we've tested it.
- Every error on the way should say what's wrong and which `.env` key or step fixes it.

## Packaging: reuse what exists

| Need                          | Already offered                        | Our effort                  |
| ----------------------------- | -------------------------------------- | --------------------------- |
| Slack change notifications    | Flagsmith's built-in Slack integration | None, link its docs         |
| Creating the Slack app        | App manifest                           | One manifest file           |
| No public URL                 | Socket Mode setting in the manifest    | One setting                 |
| Message layout                | Block Kit, Block Kit Builder           | Design only                 |
| Running Flagsmith             | Flagsmith's official docker-compose    | Copy its services, add ours |
| API exploration               | Swagger at `/api/v1/docs/`             | Link it                     |
| Webhook security              | Built-in HMAC signature                | Verify it                   |
| Trying Teams without a tenant | Agents Playground                      | README step                 |

## Packaging checklist

- [x] `docker-compose.yml`: Flagsmith (API, task processor, database), the bot, a demo app (tested Nov 29: webhook to Teams card and demo shop update end to end)
- [x] Slack app manifest with Socket Mode, `/flag`, interactivity, scopes (`slack-manifest.yml`)
- [x] Agents Playground steps (README and [06-teams-setup.md](06-teams-setup.md)); no Teams app package
- [x] Start scripts for the Playground path: `scripts/start-local.ps1` (Windows) and `scripts/start-local.sh` (Linux and macOS)
- [x] Fresh-stack hand test (Nov 29): bundled Flagsmith set up from the README, Slack in Docker (status, kill switch with the shop recovering, production approval by a second account, subscribe with a dashboard flip) and Teams in the Playground
- [x] `.env.example`: only needed keys, each with where to find it
- [ ] Seed script: demo project, environments and flags via the Admin API on first start (cut; README Quick start lists the dashboard steps)
- [ ] README with a Quick start that follows the new user journey, one GIF, and "How we used Flagsmith" (written; GIF and video link still to add)
- [x] MIT `LICENSE`
- [ ] Clean-machine test: partner follows the README alone; each question becomes a README fix

## README outline

1. One line: "An open-source Slack and Teams integration for self-hosted Flagsmith."
2. GIF of status, kill switch and approval
3. Why: what the built-in Slack integration does and doesn't do
4. Quick start (the 6 steps of the new user journey)
5. Commands
6. How we used Flagsmith (Admin API, webhooks, environments, built-in Slack integration)
7. Architecture (ports and adapters diagram)
8. Teams setup, and the Agents Playground option (start script)
9. Security notes: approvals, permissions list, webhook signatures, secrets in `.env`
10. License
