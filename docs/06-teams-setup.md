# Teams setup guide

Goal: a working Teams bot that answers in under 3 hours on Nov 26. Start with the free local tools; move to real Teams only if we have a tenant.

## How a Teams bot differs from our Slack bot

|               | Slack                                         | Teams                                                                                                                          |
| ------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Connection    | Bot connects out (Socket Mode), no public URL | Teams calls our HTTP endpoint `/api/messages`; real Teams needs a public HTTPS URL (tunnel)                                    |
| Commands      | Slash command `/flag`                         | No slash commands: users type `@Flagbot status checkout`                                                                       |
| Rich messages | Block Kit                                     | Adaptive Cards                                                                                                                 |
| Free testing  | Free workspace                                | DevTools in the browser, or Agents Playground; real Teams needs a Microsoft 365 account with custom app upload ("sideloading") |
| Notifications | Post to a channel                             | Proactive message to a saved conversation reference                                                                            |

## Path A: local testing, no Microsoft account (start here)

1. Install tools:
   - `npm install -g @microsoft/teams.cli @microsoft/m365agentsplayground`
   - Check: `teams --version`
2. Learn with Microsoft's sample in a scratch folder **outside our repo**:
   - `teams project new typescript echo-bot`
   - `cd echo-bot`, `npm install`, `npm run dev`
   - The bot listens on port 3978; DevTools opens at `http://localhost:3979/devtools`, where you can chat with it in the browser.
   - Agents Playground is the other option (it opens at `http://localhost:56150`).
3. Read the sample's `src/index.ts`: it creates an `App`, listens for `message`, and replies with `send`.

## Path B: real Teams (only with a tenant that allows custom apps)

Optional. We have a possible company Microsoft 365 account; use it only with the company's OK, in a test chat, and never for the demo's main path.

1. `teams login`, then `teams status`. It must say **Sideloading: enabled**; if not, an admin has to turn on custom app upload.
2. Start a tunnel to port 3978 (Dev Tunnels or ngrok) to get an `https://` address.
3. `teams app create --name flagbot --endpoint https://<tunnel-host>/api/messages --env .env`
   - Registers the bot, writes its credentials into `.env`, and prints an "Install in Teams" link.
4. Run the bot, open the link, add it to a chat or team, send `@Flagbot help`.

The CLI reports Azure CLI as not required for its quickstart. If outbound replies fail with 401 on a portal-only registration, fall back to Path A for the demo.

## Fitting it into our design

- `npm i @microsoft/teams.apps` inside our service.
- The Teams adapter is one folder: receive message, strip the @mention, pass text to the core parser, render the neutral reply as an Adaptive Card.
- Buttons on approval cards send a card action back to the bot; the adapter turns it into an approve or reject command.
- Notifications: save the conversation reference when the bot is added or first messaged, in the Teams adapter's own table keyed by `Place`; send to it when a flag changes.
- Teams channels have no private messages: a reply the core marks `private` is sent as a normal reply in the thread.
- In Docker the bot exposes port 3978 for Teams and talks to Flagsmith over the internal network.

## Hour-by-hour (Nov 26)

| Time   | Task                                                                               | Done when                          |
| ------ | ---------------------------------------------------------------------------------- | ---------------------------------- |
| Hour 1 | Run the sample, chat in DevTools, read the code                                    | Echo replies in the browser        |
| Hour 2 | Same `App` inside our repo's Teams adapter, `help` and `status` with a fixed reply | `@Flagbot status x` returns a card |
| Hour 3 | Wire to the core and Flagsmith adapter                                             | Real flag state shows in the card  |

## To check in the docs on Nov 26

- Exact event name for card button clicks in the TypeScript SDK
- How to send a proactive message and what to store for it
- How mentions appear in the incoming text

Docs: https://microsoft.github.io/teams-sdk/typescript/ and https://github.com/microsoft/teams.ts
