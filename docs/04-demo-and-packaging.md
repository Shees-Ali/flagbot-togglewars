# Demo and packaging

## Demo video script (about 2.5 minutes)

1. Problem (20 s): a flag change breaks production. Flagsmith's own Slack message says "Flag state updated" but not what, and you can't act on it.
2. `docker compose up`: self-hosted Flagsmith, the bot and the demo app start together.
3. In Slack, `/flag status checkout`: the culprit, on in production.
4. `/flag off checkout prod "checkout errors"`: the demo app recovers on screen.
5. A teammate requests turning it back on; another approves with one click; the message updates.
6. Same status and approval in Teams (or Agents Playground).
7. Close: works on a private network (Socket Mode), open source, one command to run.

## Packaging: reuse what exists

| Need | Already offered | Our effort |
| --- | --- | --- |
| Slack change notifications | Flagsmith's built-in Slack integration | None, link its docs |
| Creating the Slack app | App manifest | One manifest file |
| No public URL | Socket Mode setting in the manifest | One setting |
| Message layout | Block Kit, Block Kit Builder | Design only |
| Running Flagsmith | Flagsmith's official docker-compose | Copy its services, add ours |
| API exploration | Swagger at `/api/v1/docs/` | Link it |
| Webhook security | Built-in HMAC signature | Verify it |
| Trying Teams without a tenant | Agents Playground | README step |

## Packaging checklist

- [ ] `docker-compose.yml`: Flagsmith (API, database), the bot, a demo app
- [ ] Slack app manifest with Socket Mode, `/flag`, interactivity, scopes
- [ ] Teams app package or Agents Playground steps
- [ ] `.env.example`: only needed keys, each with where to find it
- [ ] Seed script: demo project, environments and flags via the Admin API on first start
- [ ] README with a 5-step Quick start, one GIF, and "How we used Flagsmith"
- [ ] MIT `LICENSE`
- [ ] Clean-machine test: partner follows the README alone; each question becomes a README fix

## README outline

1. One line: "An open-source Slack and Teams integration for self-hosted Flagsmith."
2. GIF of status, kill switch and approval
3. Why: what the built-in Slack integration does and doesn't do
4. Quick start (5 steps)
5. Commands
6. How we used Flagsmith (Admin API, webhooks, environments, built-in Slack integration)
7. Architecture (ports and adapters diagram)
8. Teams setup, and the Agents Playground option
9. Security notes: approvals, permissions list, webhook signatures, secrets in `.env`
10. License
