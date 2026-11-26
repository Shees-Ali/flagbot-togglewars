# Research

## Flagsmith

- Two APIs: the Flags API (public environment key, used by apps) and the Admin API (secret organisation key, used by us). https://docs.flagsmith.com/api
- Admin API auth header: `Authorization: Api-Key <token>`. https://docs.flagsmith.com/integrating-with-flagsmith/flagsmith-api-overview/admin-api/authentication
- Swagger on every instance, including self-hosted: `/api/v1/docs/`.
- Updating flags: compare the newer `__future__` PATCH endpoint with the older `featurestates` endpoint. https://docs.flagsmith.com/integrating-with-flagsmith/flagsmith-api-overview/admin-api/updating-flags
- Environment webhooks fire on flag changes with `changed_by`, `new_state`, `previous_state`, signed with `X-Flagsmith-Signature` (HMAC-SHA256 of the body). Failed deliveries are not retried. https://hookdeck.com/webhooks/platforms/guide-to-flagsmith-webhooks-features-and-best-practices
- Open-source limits: one project, no role-based access control, no audit log, no change requests. Our bot does its own permissions and logging. https://docs.flagsmith.com/version-comparison

### Flagsmith's built-in Slack integration (tested locally, Nov 25)

- Works on self-hosted once the API gets `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET` (found in `api/app/settings/common.py`).
- Asks Slack only for `chat:write`, `channels:read`, `channels:join` (from `api/integrations/slack/views.py`). No slash commands, no interactivity.
- One environment to one channel.
- Messages we saw in our practice run:
  - "New Flag / Remote Config created: new_checkout"
  - "Remote config value updated for feature: new_checkout"
  - "Flag state updated for feature: new_checkout"
  - Each with Environment and User fields.
- Gaps: doesn't say whether the flag is now on or off, doesn't show old or new value, no buttons. Good "before" for the demo.

### Integrations Flagsmith has today

Amplitude, Backstage, Code References, Datadog, Dynatrace, MCP Server, GitHub, GitLab, Grafana, Heap, Jira, Mixpanel, New Relic, RudderStack, Segment, Sentry, Slack, Webhook. No Microsoft Teams.

Flagsmith's onboarding survey lists Microsoft Teams among tools users use (`frontend/common/constants.ts`, `integrationSummaries`), but there is no Teams integration in the backend.

## Slack

- Socket Mode: the bot connects out over a WebSocket, so no public URL is needed. Fits self-hosted Flagsmith on a private network. Socket Mode apps can't be listed in the public Slack Marketplace; teams install from our manifest. https://api.slack.com/socket-mode
- Self-hosted users want this: GitLab issue asking for Socket Mode for unreachable instances. https://gitlab.com/gitlab-org/gitlab/-/issues/416491
- App manifests define name, scopes, slash commands, interactivity and Socket Mode in one file. https://docs.slack.dev/reference/app-manifest
- Bolt for JavaScript supports Socket Mode; .NET only has community libraries (e.g. Slack.NetStandard).
- Benchmark: LaunchDarkly's Slack app lets you view, subscribe to and toggle flags. https://launchdarkly.com/docs/integrations/slack
- Free plan allows up to 10 apps, custom apps included. https://slack.com/help/articles/115002422943

## Microsoft Teams

- Bot Framework SDK and TeamsFx are being retired. For a Teams-only bot use the Teams SDK (TypeScript, C#, Python). https://github.com/microsoft/teams-sdk
- Teams needs a public HTTPS endpoint; use Dev Tunnels for local work.
- Microsoft 365 Agents Playground tests a bot without a tenant, tunnel or bot registration.
- Adaptive Cards are Teams' version of Block Kit.
- Proactive messages are needed for notifications.
- Benchmark: LaunchDarkly's Teams app. https://launchdarkly.com/docs/integrations/microsoft-teams

## Cost check

| Item                                                   | Free?                                                                                                |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Self-hosted Flagsmith                                  | Yes                                                                                                  |
| Slack workspace and our app                            | Yes (10-app limit)                                                                                   |
| Teams in Agents Playground                             | Yes                                                                                                  |
| Real Teams tenant                                      | Risk: free M365 developer sandbox is eligibility-based; trials want a card. Don't enter card details |
| Teams bot registration                                 | Teams channel is free; Azure Bot resource needs a subscription                                       |
| Dev Tunnels, ngrok, Docker Desktop, Node, VS Code, OBS | Yes                                                                                                  |

## Demand evidence (why this is worth building)

- LaunchDarkly built full Slack and Teams apps and reports rising Teams usage.
- Unleash, CloudBees and ConfigCat all send flag updates to Teams.
- LaunchDarkly allows toggling in Slack but not in Jira: teams want to act on flags where they talk, especially during incidents.
