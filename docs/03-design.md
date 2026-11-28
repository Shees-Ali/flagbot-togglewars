# Design

## Shape: ports and adapters

The core holds every rule and knows no SDK. It talks only to ports. Each adapter implements one port.

| Part              | Type    | Job                                                                                                                  |
| ----------------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| Core              | Domain  | Command parser, commands, permissions, approvals, audit log, subscriptions, notification fan-out                     |
| ChatPort          | Port    | Commands in from chat, neutral messages out                                                                          |
| Slack adapter     | Adapter | Bolt, Socket Mode, renders neutral messages as Block Kit                                                             |
| Teams adapter     | Adapter | Teams SDK, renders neutral messages as Adaptive Cards                                                                |
| FlagsPort         | Port    | Read and change flags                                                                                                |
| Flagsmith adapter | Adapter | Admin API with Api-Key, base URL of any self-hosted instance (Flagsmith SaaS should work the same way; to test once) |
| EventsPort        | Port    | Flag change events in                                                                                                |
| Webhook receiver  | Adapter | Verifies `X-Flagsmith-Signature`, turns payloads into events                                                         |
| StorePort         | Port    | Approvals, audit entries, subscriptions (Teams conversation references stay in the Teams adapter)                    |
| Storage adapter   | Adapter | SQLite (`node:sqlite`): approvals, audit log, subscriptions                                                          |

Rules:

- Block Kit and Adaptive Cards never appear in the core. The core returns a neutral message and each chat adapter draws it its own way.
- Adapters hold no business rules.
- Adding Mattermost or Discord later means one new adapter.
- The core is tested with fake adapters.

## One product, platforms optional

- Flagbot ships as one product: one codebase, one container, one `docker-compose.yml`.
- Slack and Teams are each switched on by config. If the Slack tokens are in `.env`, the Slack adapter starts; if the Teams credentials are there, the Teams adapter starts.
- A team that uses only Slack never touches Teams setup, and the other way round.
- At least one platform must be configured; the bot refuses to start with neither and says which keys are missing.
- Each team runs its own copy next to its own Flagsmith. We do not run a hosted, shared bot (see [01-plan.md](01-plan.md), Not building).

The core contract (command in, message out, port methods) was decided on Nov 26. See [05-implementation-plan.md](05-implementation-plan.md).

## Commands (Slack and Teams)

| Command                       | Who can run it               | Behaviour                                                                                                |
| ----------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| `status <flag>`               | Anyone                       | One line per environment: on/off, value. Suggests close names when the flag isn't found                  |
| `search <text>`               | Anyone                       | Up to 10 matching flags; says when there may be more                                                     |
| `on <flag> <env>`             | Operators                    | Non-production: immediate. Production: approval request                                                  |
| `off <flag> <env> <reason>`   | Operators                    | Always immediate, reason required, visible to the channel                                                |
| `approve <id>`                | Approvers, not the requester | Same as clicking Approve on a production request                                                         |
| `reject <id>`                 | Approvers or the requester   | Same as clicking Reject; changes nothing                                                                 |
| `subscribe <flag or *> <env>` | Anyone                       | Notify this channel or conversation on changes                                                           |
| `setup`                       | Anyone                       | Checks the Flagsmith connection, lists the environments found and marks production, says what is missing |
| `whoami`                      | Anyone                       | Shows your chat user ID, to copy into the operators and approvers lists                                  |
| `help`                        | Anyone                       | List of commands                                                                                         |

- Slack: `/flag <command> ...`
- Teams has no slash commands: `@Flagbot <command> ...`
- Both adapters pass raw text to one parser in the core.
- `on` or `off` for a flag that is already in that state changes nothing and writes no audit entry; the reply says so privately.
- A refused `on` or `off` (not an operator) shows the person's `platform:userId`, so it can be added to `FLAGBOT_OPERATORS` straight away.
- `setup` warns when no environment matches `FLAGBOT_PRODUCTION_ENVIRONMENTS`, when `FLAGBOT_OPERATORS` is empty, and when an operator has no approver other than themselves. If Flagsmith can't be reached, it shows the error and the `.env` keys to check.

## Approval flow

1. Requester runs `on checkout prod`.
2. Bot posts a request with Approve and Reject buttons, in the same channel only.
3. A different person on the approvers list clicks Approve. The requester approving their own request is refused.
4. Core re-reads the state, calls FlagsPort, re-reads again, then updates the message: who approved, before, after, time.
5. Audit entry written: who asked, who approved, before, after, time.
6. Each request resolves once (double clicks are safe) and expires after 30 minutes. Expiry is checked when someone clicks; there is no timer.

- If nobody on the approvers list besides the requester could approve, `on` refuses straight away and says to add a second approver, so no request sits there unapprovable.
- Approve claims the request first, then changes the flag, so two quick clicks can never both act. If Flagsmith fails after the claim, the request stays approved with no change and no audit entry; the requester asks again.
- If the flag is already on when someone approves, the request is marked approved and nothing changes.
- Reject is open to any approver and to the requester (withdrawing their own request). Nothing changes, so there is no audit entry.
- A click edits the request message in place. A typed `approve <id>` or `reject <id>` posts a new message, and the old buttons then answer "already approved" privately.

## Permissions

Open-source Flagsmith has no role-based access control, so the bot keeps its own lists in config: operators (can change non-production and request production) and approvers (can approve production). Chat user IDs, written `platform:userId` (for example `slack:U123`), as shown by `whoami`.

## State and webhooks

- Every command re-reads state from the Admin API before acting. Webhooks can be lost (Flagsmith retries only on connection errors), so they never drive a change.
- Webhooks are used only to notify subscribed channels. Open approval messages are updated when someone clicks, not by webhooks.
- `changed_by` is the user's email for a dashboard change and the API key's name for an API change, so a change made through Flagbot shows the key's name (name the key `Flagbot`).

## Message sketches

- Status: flag name, description, one line per environment with on/off and value, link to dashboard.
- Approval request: who asked, flag, environment, change (off to on), expiry time, request ID (for typing `approve <id>`), Approve and Reject buttons.
- Turned on outside production: flag, environment, who, change, time.
- Kill switch done: flag, environment, who, reason, time.
- Notification: flag, environment, old to new state, who changed it.
