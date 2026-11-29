# Teams setup guide

Flagbot runs in Teams through the Teams SDK for TypeScript (`@microsoft/teams.apps` 2.2.1). Try it locally in Microsoft 365 Agents Playground with no Microsoft account; move to real Teams only with a tenant that allows custom apps.

## How a Teams bot differs from our Slack bot

|               | Slack                                         | Teams                                                                                       |
| ------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Connection    | Bot connects out (Socket Mode), no public URL | Teams calls our HTTP endpoint `/api/messages`; real Teams needs a public HTTPS URL (tunnel) |
| Commands      | Slash command `/flag`                         | No slash commands: users type `@Flagbot status checkout` (in a personal chat, no mention)   |
| Rich messages | Block Kit                                     | Adaptive Cards (version 1.5)                                                                |
| Free testing  | Free workspace                                | Agents Playground; real Teams needs a Microsoft 365 account with custom app upload          |
| Notifications | Post to a channel                             | Proactive message to the conversation that subscribed                                       |

## Path A: Agents Playground, no Microsoft account (start here)

Teams DevTools (`@microsoft/teams.dev`) is deprecated, so we don't use it.

Quickest: `scripts/start-local.ps1` (Windows) or `scripts/start-local.sh` (Linux and macOS) does steps 2 to 4 below. It keeps Flagsmith and the demo shop in Docker, stops the Docker bot, runs Flagbot on the machine with `TEAMS_LOCAL=true` and `FLAGSMITH_API_URL` set for that run only, and opens the Playground through `npx`. The README's "Teams and Agents Playground" section has the details.

By hand:

1. The Playground runs through `npx` with no global install: `npx -y -p @microsoft/m365agentsplayground agentsplayground ...` (the first run downloads it).
2. In `.env`, set `TEAMS_LOCAL=true` and leave `CLIENT_ID`, `CLIENT_SECRET` and `TENANT_ID` empty. Flagbot refuses to start if `TEAMS_LOCAL` is set next to real credentials, because local mode accepts requests without Teams sign-in. Set `FLAGSMITH_API_URL=http://localhost:<FLAGSMITH_PORT>/api/v1` (8000 by default); a URL pointing at another Flagsmith fails with "Flagsmith rejected the API key".
3. `docker compose stop flagbot`, then `npm run dev`. The log ends with `Teams listening on http://localhost:3978/api/messages`. Set `TEAMS_PORT` to use another port.
4. In a second terminal: `npx -y -p @microsoft/m365agentsplayground agentsplayground -e http://localhost:3978/api/messages -c msteams`
   - It prints `Listening on <port>`; open `http://localhost:<port>` (56150 unless that port is busy).
   - Use `-c msteams`: the Approve and Reject buttons send a Teams-only invoke (`adaptiveCard/action`), which the `emulator` channel may not send.
5. Type `help`, `whoami` and `status <flag>`. `whoami` shows the Playground user as `teams:00000000-0000-0000-0000-0000000000020`; add it to `FLAGBOT_OPERATORS` and restart to try `off` and `on`.

### Testing the production approval in the Playground

The Playground has one signed-in user (Alex Wilber), and an approval needs a second person. What works:

- Clicking Approve as the requester: the refusal shows as a note under the card, only for the clicker, and the card stays as it was.
- A second approver: the Playground's **Mock an Activity > Custom activity** lets you send any activity with any `from`. Copy the Approve click from the Log Panel (click the `invoke` line), change `from` to another user (for example `"aadObjectId": "00000000-0000-0000-0000-0000000000021"`, which you also add to `FLAGBOT_APPROVERS`) and send it. Posting the same JSON to `http://localhost:3978/api/messages` with `curl` works too, since local mode needs no token.
- After an approval, the request card is replaced in place by the result.

## Path B: real Teams (only with a tenant that allows custom apps)

Optional. Use a company tenant only with the company's OK, in a test chat, and never for the demo's main path.

1. `npm install -g @microsoft/teams.cli`, then `teams login` and `teams status`. It must say **Sideloading: enabled**.
2. Start a tunnel to port 3978 (Dev Tunnels or ngrok) to get an `https://` address.
3. `teams app create --name flagbot --endpoint https://<tunnel-host>/api/messages --env .env`. It writes `CLIENT_ID`, `CLIENT_SECRET` and `TENANT_ID` into `.env` and prints an "Install in Teams" link. Remove `TEAMS_LOCAL` first.
4. `npm run dev`, open the link, add Flagbot to a chat or team, send `@Flagbot help`.

The same code runs in both paths: the credentials alone decide the mode.

## How the adapter works

- `src/adapters/teams/` mirrors the Slack adapter, one file per job: input mapping, card rendering, reply mapping, one handler per event.
- Messages arrive on the SDK's `message` route. The SDK strips the `@Flagbot` mention (`activity.mentions.stripText`); the adapter also removes any leftover `<at>` tag, `@name` or `&nbsp;` before passing the text to the core parser.
- The user ID is `from.aadObjectId` (the same person in every chat and team), falling back to `from.id`. Lists use `teams:<id>`.
- Replies are Adaptive Cards: the title coloured by tone, the text, fields as a FactSet (blank values show `(none)`), buttons as `Action.Execute` with verb `flagbot` and data `{ flagbot: 'approve' | 'reject', approvalId }`, and the Flagsmith link as `Action.OpenUrl`.
- Card text escapes `<`, `>` and `&`: Teams reads `<flag>` as an HTML tag and hides it otherwise.
- Clicks arrive on the `card.action` route, and the handler's return value is the invoke response:
  - A reply with `replaceOriginal` returns the new card (`application/vnd.microsoft.card.adaptive`). Teams shows that card only to the clicker, so the adapter also edits the original message (`replyToId`) so everyone sees the result.
  - Any other reply (a refusal) returns a text note (`application/vnd.microsoft.activity.message`) that only the clicker sees; the card stays.
- Teams has no private messages in chats or channels, so a `private` reply is sent like any other.
- When the core throws, a message gets a generic error card and a click gets a generic error note; the details go to the bot log, never the activity or credentials.

## Notifications

- `@Flagbot subscribe <flag or *> <env>` in a chat or channel; Flagbot posts a card there whenever Flagsmith sends a webhook for that flag.
- Teams needs the conversation's `serviceUrl` to post. The adapter remembers it from every incoming message (in memory). Real Teams falls back to the SDK default when it hasn't heard from a conversation since a restart. In the Playground, send any message in the conversation after restarting Flagbot or the Playground, because the Playground's address changes every run.
- Tested end to end with a local self-hosted Flagsmith (`SSRF_ALLOWED_HOSTS: host.docker.internal`): a dashboard flip posted a card to the Playground and to Slack, showing the flag, environment, who changed it (the user's email, or the API key's name for API changes), on → off and the time.

## Not built yet

- Saving conversation addresses across restarts (a table keyed by `Place`).
- In Docker the bot exposes port 3978 for Teams and 3979 for webhooks, and talks to Flagsmith over the internal network.
- The Playground does not work with the bot in Docker: it tells the bot to reply to `localhost:<port>`, which inside the container is the container itself (tested Nov 29: `ECONNREFUSED`). For the Playground, run Flagbot on the host with `npm run dev` (or the start scripts) and keep Flagsmith in compose. Compose maps `host.docker.internal` on the Flagsmith services so webhooks reach the host bot on Linux Docker Engine too (Docker Desktop has it built in). Running the Playground as a compose service sharing the bot's network failed because it tries to open a browser on start.

Docs: https://microsoft.github.io/teams-sdk/typescript/, https://microsoft.github.io/teams-sdk/developer-tools/agents-playground and https://learn.microsoft.com/en-us/microsoftteams/platform/task-modules-and-cards/cards/universal-actions-for-adaptive-cards/work-with-universal-actions-for-adaptive-cards
