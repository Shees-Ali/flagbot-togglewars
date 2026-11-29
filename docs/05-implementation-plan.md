# Implementation plan

## Stack (decided)

| Area      | Choice                                                                                                                                                                                                                                                                 |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language  | Node 22.13+ with TypeScript                                                                                                                                                                                                                                            |
| Slack     | Bolt for JS in Socket Mode                                                                                                                                                                                                                                             |
| Teams     | Teams SDK for TypeScript (`@microsoft/teams.apps`), tested in Microsoft 365 Agents Playground (DevTools is deprecated)                                                                                                                                                 |
| Storage   | SQLite file on a Docker volume (confirmed Nov 26 over Postgres: no extra service for teams using their own Flagsmith or SaaS). Through Node's built-in `node:sqlite` (decided Nov 27 over better-sqlite3: no dependency and no native build), which is why Node 22.13+ |
| Tests     | Vitest; core tested with fake adapters                                                                                                                                                                                                                                 |
| Packaging | One `docker-compose.yml`: Flagsmith (API, Postgres, task processor), our bot, demo app                                                                                                                                                                                 |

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
    config/             reads .env into typed config
    app.ts              wires adapters to core
  demo-app/             demo coffee shop whose checkout, prices and banner follow its flags
  scripts/start-local.* Agents Playground path: Flagsmith in Docker, Flagbot on the machine (.ps1 Windows, .sh Linux and macOS)
  scripts/seed          demo project, environments, flags (cut Nov 29: README lists the dashboard steps)
  slack-manifest.yml
  docker-compose.yml
  .env.example
```

## Open decisions (settle Nov 26 morning, before splitting up)

- [x] Core contract: see "Core contract" below
- [x] Port method names for FlagsPort, StorePort, ChatPort, EventsPort: see below
- [x] Approval expiry: 30 minutes, checked when someone clicks
- [x] Project name: Flagbot (ToggleWars is the hackathon's name)

## Core contract (decided Nov 26)

### Types in and out

```ts
type Platform = 'slack' | 'teams';
type Actor = { platform: Platform; userId: string; displayName: string };
type Place = { platform: Platform; conversationId: string; threadId?: string };

type ChatAction = { name: 'approve' | 'reject'; approvalId: string };

// Anything a person does in chat; the adapter strips the @mention or /flag first.
type ChatInput =
  | { kind: 'text'; actor: Actor; place: Place; text: string }
  | { kind: 'action'; actor: Actor; place: Place; action: ChatAction };

type Reply = {
  visibility: 'private' | 'channel';
  replaceOriginal: boolean; // true when answering a button click
  message: NeutralMessage;
};

type NeutralMessage = {
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  text?: string;
  fields: { label: string; value: string }[];
  buttons: { label: string; style: 'primary' | 'danger'; action: ChatAction }[];
  link?: { label: string; url: string };
};

type Environment = { name: string; key: string; isProduction: boolean };
type Flag = { id: number; name: string; description: string };
type FlagState = {
  featureStateId: number;
  environmentKey: string;
  enabled: boolean;
  value: string | null;
};

type FlagChangedEvent = {
  environmentKey: string;
  flagName: string;
  before: { enabled: boolean; value: string | null };
  after: { enabled: boolean; value: string | null };
  changedBy: string | null;
  at: Date;
};
```

### Core API

```ts
createCore(deps: CoreDeps): {
  handleChat(input: ChatInput): Promise<Reply>;
  handleFlagChanged(event: FlagChangedEvent): Promise<void>; // fans out through ChatPort
}

type CoreDeps = {
  flags: FlagsPort;
  store: StorePort;
  chats: Partial<Record<Platform, ChatPort>>; // only the platforms that are configured
  clock: Clock;
  config: CoreConfig;
};

type CoreConfig = {
  productionEnvironments: string[]; // environment names, e.g. ['prod']
  operators: string[];              // 'slack:U123', 'teams:29:abc'
  approvers: string[];
  approvalTtlMinutes: number;       // 30
  dashboardUrl: string;
};
```

`app.ts` wires `events.onFlagChanged(core.handleFlagChanged)`.

### Ports

```ts
interface FlagsPort {
  listEnvironments(): Promise<{ name: string; key: string }[]>;
  findFlag(name: string): Promise<Flag | null>;
  searchFlags(text: string, limit: number): Promise<Flag[]>;
  getStates(flagId: number): Promise<FlagState[]>;
  getState(flagId: number, environmentKey: string): Promise<FlagState | null>;
  setEnabled(environmentKey: string, featureStateId: number, enabled: boolean): Promise<FlagState>;
}

interface StorePort {
  createApproval(request: NewApproval): Promise<Approval>;
  getApproval(id: string): Promise<Approval | null>;
  // Returns true only for the first caller while the request is pending.
  resolveApproval(
    id: string,
    outcome: 'approved' | 'rejected' | 'expired',
    by: Actor | null,
    at: Date,
  ): Promise<boolean>;
  appendAudit(entry: AuditEntry): Promise<void>;
  addSubscription(subscription: Subscription): Promise<void>;
  findSubscribers(flagName: string, environmentKey: string): Promise<Place[]>;
}

interface ChatPort {
  post(place: Place, message: NeutralMessage): Promise<void>; // notifications only
}

interface EventsPort {
  onFlagChanged(handler: (event: FlagChangedEvent) => Promise<void>): void;
}

interface Clock {
  now(): Date;
}

type Approval = {
  id: string;
  flagId: number;
  flagName: string;
  environmentKey: string;
  requestedBy: Actor;
  place: Place;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  createdAt: Date;
  expiresAt: Date;
  resolvedBy: Actor | null;
  resolvedAt: Date | null;
};
type NewApproval = Omit<Approval, 'id' | 'status' | 'resolvedBy' | 'resolvedAt'>;

type AuditEntry = {
  at: Date;
  actor: Actor;
  approver: Actor | null;
  action: 'on' | 'off';
  flagName: string;
  environmentKey: string;
  before: boolean;
  after: boolean;
  reason: string | null;
};

type Subscription = { flagName: string | '*'; environmentKey: string; place: Place };
```

### Rules

- Commands return a `Reply`. `ChatPort` is used only for pushes nobody asked for (notifications).
- A button click arrives as `kind: 'action'`. Typed `approve <id>` and `reject <id>` also work, through the same permission check.
- The answer to a click sets `replaceOriginal: true`; Slack and Teams edit the clicked message, so the core stores no message IDs.
- The message shape is fixed. Adapters draw it as Block Kit or Adaptive Cards; nothing chat-specific reaches the core.
- Environments come from `FlagsPort.listEnvironments()`; config only names the production ones. FlagsPort only ever sees environment keys. The Flagsmith project ID lives in the Flagsmith adapter's config, not the core.
- Users in config are written `platform:userId`, as shown by `whoami`. A bare ID stops start-up with a message showing the right form.
- Expiry is checked when someone acts on a request; no timer. An expired request answers "expired, ask again".
- For `off`, everything after the environment is the reason; quotes are optional.
- User mistakes (unknown flag, missing reason, no permission) come back as a `danger` message, usually `private`. Only real failures (Flagsmith down) throw; the adapter then shows a generic error.
- Visibility: `status`, `search`, `help`, `setup`, `whoami` and errors are `private`. `on`, `off`, approval requests and results, and `subscribe` are `channel`.
- Approval requests are posted only in the channel where they were asked.

### Adapter-side decisions

- Teams has no private messages in chats or channels; a `private` reply is sent like any other reply.
- Teams listens on `http://localhost:3978/api/messages` (`TEAMS_PORT` changes the port). `TEAMS_LOCAL=true` runs it for Agents Playground with no sign-in, and is refused next to real credentials.
- The Teams user ID is `from.aadObjectId` (stable across chats and teams), falling back to `from.id`.
- Teams buttons are `Action.Execute` with verb `flagbot` and data `{ flagbot, approvalId }`. A click with `replaceOriginal` returns the new card and also edits the original message, because the returned card alone changes only the clicker's view. A refused click returns a text note only the clicker sees, and the card stays.
- Teams card text escapes `<`, `>` and `&`, because Teams reads `<flag>` as an HTML tag.
- When the core throws, Teams shows a generic error card (or note, for a click) and the bot log gets the details.
- `subscribe <flag or *> <env>` is open to anyone, saves the flag under Flagsmith's spelling, and answers in the channel. A notification goes to every place subscribed to that flag or to `*` in that environment; one failed place doesn't stop the others.
- The webhook receiver listens on `http://localhost:3979/webhooks/flagsmith` (`FLAGBOT_WEBHOOK_PORT`) and starts only when `FLAGSMITH_WEBHOOK_SECRET` is set. It checks `X-Flagsmith-Signature`, answers 200 before posting (Flagsmith waits 10 seconds), and ignores identity and segment overrides, deletions and other events. Webhooks name the environment by ID, so the receiver looks up its API key.
- Flagsmith refuses webhook URLs on private or internal addresses (SSRF protection). A self-hosted Flagsmith must list Flagbot's host in `SSRF_ALLOWED_HOSTS` (our compose sets `flagbot.internal,host.docker.internal`: the first for Flagbot in compose, the second for Flagbot run on the host). Flagsmith also rejects webhook hosts without a dot, so the compose bot has the network alias `flagbot.internal` and its webhook URL is `http://flagbot.internal:3979/webhooks/flagsmith`.
- Slack posts notifications with `chat.postMessage` (in the thread, if subscribed from one); a private channel needs the bot invited.
- Teams posts notifications through the SDK's API client to the conversation's last `serviceUrl` (kept in memory), falling back to the SDK default for real Teams. `app.send()` is not used because it needs real credentials. In the Playground a conversation must message Flagbot after each restart before it can receive notifications.
- Teams conversation references live in the Teams adapter's own table, keyed by `Place`. They are not part of StorePort.
- Slack acks every command and click first (Slack's 3-second limit), then answers through `response_url`.
- Slack shows a `private` reply as an ephemeral "Only visible to you" message and a `channel` reply with `in_channel`.
- A Slack click with `replaceOriginal` edits the clicked message (`replace_original`) and keeps who can see it. A refused click answers privately and leaves the request as it was.
- Slack buttons use `action_id` `flagbot_approve` or `flagbot_reject`, with the approval ID as the button's value. The adapter ignores (but acks) any other button.
- Slack bot scopes: `commands`, `chat:write`, and `chat:write.public` (so notifications can later reach public channels without an invite).
- When the core throws, Slack shows a private generic error and the bot log gets the details; the request message is left alone.

## Flagsmith side first

Build and test this before any chat code. Confirm each call in Swagger at `http://localhost:8000/api/v1/docs/` (the raw schema is at `/api/v1/swagger.json`).

Admin API routes found in Flagsmith's source (`api/api/urls/v1.py`, `projects/urls.py`, `environments/urls.py`):

| Need                              | Call                                                                                    |
| --------------------------------- | --------------------------------------------------------------------------------------- |
| List projects                     | `GET /api/v1/projects/`                                                                 |
| List environments of a project    | `GET /api/v1/environments/?project=<project id>`                                        |
| List or search flags              | `GET /api/v1/projects/<project id>/features/` (check the `search` filter in Swagger)    |
| A flag's state in one environment | `GET /api/v1/environments/<env key>/featurestates/?feature=<feature id>`                |
| Turn a flag on or off             | `PATCH /api/v1/environments/<env key>/featurestates/<feature state id>/` with `enabled` |
| Register our webhook              | `/api/v1/environments/<env key>/webhooks/`                                              |

- Every call sends `Authorization: Api-Key <organisation key>`.
- Flagsmith's newer "future" endpoints (`environments/<key>/features/<id>/`) are marked experimental in its source. Use the stable `featurestates` route.
- Feature versioning v2 (`use_v2_feature_versioning` on the environment) changes how edits work. The adapter still reads such environments but refuses to change them, with a clear message pointing to the dashboard.
- The featurestates list also returns identity and segment overrides. The adapter keeps only the environment default (`identity` and `feature_segment` both null).
- The PATCH reply has no value, so the adapter reads the state back after every change.
- Paging follows only the query part of `next`, so the API key is never sent to a host Flagsmith names.
- The environment list is cached for 60 seconds; flag state is never cached.
- Environments are found through the Admin API and referred to by name in chat (`dev`, `prod`); config only marks which one is production.

## Day plan (Karachi time)

| Day    | Shees                                                                            | Partner                                                  | Checkpoint                    |
| ------ | -------------------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------- |
| Nov 26 | Contract, repo, compose, Flagsmith adapter, `status` and `search` in core, tests | Slack app from manifest, Socket Mode, Block Kit renderer | `/flag status` works in Slack |
| Nov 27 | Approvals, permissions, audit, SQLite, webhook receiver                          | Buttons, approval updates, kill switch, demo app         | Incident story works in Slack |
| Nov 28 | Seed script, tests, hardening                                                    | Teams adapter: all v1 commands, notifications            | Same story in Teams (local)   |
| Nov 29 | Clean-machine test, fixes, optional deploy                                       | README, GIF, video                                       | Submitted by 6 PM             |

The original split above; the work was later shared differently between us (see the status below).

## Status on Nov 29

- Done: core (parser, commands, permissions, approvals, audit, notifications), Flagsmith adapter and webhook receiver, SQLite storage, Slack and Teams adapters, `subscribe`, Dockerfile and compose, the demo shop, README, LICENSE and the Playground start scripts.
- Tested by hand on a fresh bundled Flagsmith set up from the README: Slack with the bot in Docker (status, kill switch, production approval by a second account, subscribe and a dashboard flip) and Teams in the Playground with the bot on the machine.
- Cut: the seed script (the README lists the dashboard steps instead).
- Left: a clean-machine test by someone following the README alone, the GIF and video link in the README, and the submission.

## Who owns what

The original plan. Both sides build against `src/core/types/` and `src/ports/`. Changing either is a joint decision.

| Area                                                                         | Owner   | Notes                                                             |
| ---------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------- |
| `src/core/` (parser, commands, permissions, approvals, audit, notifications) | Shees   | `help` works today, so chat adapters can call the core on day one |
| `src/adapters/flagsmith/` (Admin API client, webhook receiver)               | Shees   |                                                                   |
| `src/adapters/storage/`                                                      | Shees   |                                                                   |
| `src/config/`, `src/app.ts` wiring, `docker-compose.yml`, `scripts/seed`     | Shees   | Partner adds the Slack and Teams start-up in `app.ts`             |
| `src/adapters/slack/`, `slack-manifest.yml`                                  | Partner | Block Kit renderer, `/flag`, buttons as `kind: 'action'`          |
| `src/adapters/teams/`                                                        | Partner | Adaptive Cards, mention stripping, conversation references table  |
| `demo-app/`, README, GIF, video                                              | Partner |                                                                   |

Tests sit next to the code they test (`*.test.ts`).

Cut order if late: subscribe, then search, then seed script. Never approvals or the kill switch.

## Definition of done

- A stranger gets `/flag status` working within 15 minutes using only the README.
- Core tests pass with no Slack, Teams or Flagsmith running.
- Production can't be turned on without a second person.
- No secret in the repo.
