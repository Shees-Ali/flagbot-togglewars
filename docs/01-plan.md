# Plan

## One line

An open-source Slack and Microsoft Teams integration for self-hosted Flagsmith: check, search, approve and switch off feature flags from chat.

Pitch: "Flagsmith tells your Slack channel what changed. Flagbot lets you act on it, in Slack and in Teams."

## Rules that shape the plan

- Track 03: build an integration, dashboard, plugin or starter template around **self-hosted** Flagsmith.
- Track tip: "package it so others can use it without asking you how."
- Hacking window: Nov 26, 7:30 AM to Nov 29, 7:30 PM Karachi time (8:00 AM to 8:00 PM IST). No late submissions.
- One team, one project, one track.
- Submit: public GitHub repo, README with setup steps and how we used Flagsmith, short demo video.
- AI tools allowed; we must both understand and explain every line.
- Agree on ownership inside the team before submitting.

## Answers from organisers

- Track 3 requires self-hosted Flagsmith (Aayush Sharma, Discord, Nov 23).
- A public deployment is a plus; a local Docker demo is not a problem (kickoff video: https://www.youtube.com/watch?v=wm2mKxQDpHQ).
- Ask questions in the #questions channel.

## Scope

### Must have (Slack and Teams)

- `status`, `search`, `on`, `off`, `subscribe`, `help` (details in [03-design.md](03-design.md))
- Production changes need a second person to approve
- Kill switch: turning off is always immediate, with a required reason
- Every action logged in the thread and in our own audit log
- One `docker compose up`: Flagsmith, the bot, a demo app whose behaviour changes when a flag flips

### Nice to have

- Seed script for a demo project, environments and flags
- Weekly stale-flag digest using Flagsmith's Stale tag
- Staged rollout command (10%, 50%, 100%)
- Link previews when a Flagsmith flag URL is pasted
- Public deployment

### Not building

- A hosted, shared bot listed in the Slack Marketplace or Teams store with "sign in with Flagsmith". A hosted bot can't reach a Flagsmith on a private network, would hold every team's admin key, and store reviews take weeks. Each team runs its own copy instead. Possible future work.
- Slack change notifications: Flagsmith's built-in Slack integration already posts them. We link its docs.
- Changes to Flagsmith's own code. We run next to any self-hosted Flagsmith and use only its public APIs.

## Risks

| Risk                                                    | Plan                                                                                           |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| No Teams tenant                                         | Demo Teams in DevTools or Agents Playground; company account is optional, with permission only |
| Teams outbound replies fail on portal-only registration | Fall back to local testing for the demo                                                        |
| Flagsmith webhooks are not retried                      | Re-read state from the Admin API on every command; webhooks only trigger notifications         |
| Toggling production from chat looks risky to judges     | Second-person approval, required reason, audit log, permissions list                           |
| Running out of time                                     | Slack finished first; Teams second; nice-to-haves last                                         |
