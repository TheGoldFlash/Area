# AREA issue drafts

Grouped by milestone. Each issue has a short ref like `[DB1]`; the script swaps refs for real issue numbers in "Depends on" lines.

Labels used: `feature`, `docs`, `ci`, `chore` + `backend`, `frontend`, `database`, `docker`. Mobile issues use `frontend` (no mobile label exists).

## M1 - Plan (4 issues)

_Optional: only create these if the plan documents are not already tracked elsewhere. Close them tomorrow with the deliverables._

### [P1] Tech selection: back-end

Labels: `docs`

```markdown
### Goal

Compare at least two back-end stacks against our criteria (security included) and justify the final choice with exploratory code.

### Acceptance criteria

- [ ] Document compares 2+ candidates on explicit criteria (perf, ecosystem, security, team skill, testability)
- [ ] Exploratory code (PoC) linked from the document
- [ ] Concise, justified final choice

### Area

docs
```

### [P2] Tech selection: front-end (web + mobile)

Labels: `docs`

```markdown
### Goal

Compare web and Android client options and justify the final choice with exploratory code.

### Acceptance criteria

- [ ] Document compares 2+ candidates for web and for mobile, security included
- [ ] Exploratory code (PoC) linked from the document
- [ ] Concise, justified final choice

### Area

docs
```

### [P3] Tech selection: persistence

Labels: `docs`

```markdown
### Goal

Compare persistence options (DB engine, ORM / query builder, migrations) and justify the final choice.

### Acceptance criteria

- [ ] Document compares 2+ candidates on explicit criteria, security included
- [ ] Exploratory code (PoC) linked from the document
- [ ] Concise, justified final choice

### Area

docs
```

### [P4] Additional features selection, ownership and PM method

Labels: `docs`

```markdown
### Goal

Record our 7 catalogue features (AI-NODE, AI-REVIEW, AI-GUARD, SEC-SSRF, ENG-ADR, SYS-HEALTH, SYS-SECRETS), D = 12, with learning rationale and an owner each.

### Acceptance criteria

- [ ] Each feature has a learning rationale and a named owner
- [ ] D total shown against D >= 2*M
- [ ] Each member's significant architectural question is written down
- [ ] Project management method and tools are described and justified

### Area

docs
```

## M2 - MVP (34 issues)

### [DB1] Migration tooling and users table

Labels: `feature`, `database`

```markdown
### Goal

Set up the migration tool and the first table so every later schema change is versioned.

### Acceptance criteria

- [ ] Migration tool chosen and wired into the backend workspace
- [ ] Migrations run automatically on `docker compose up`
- [ ] `users` table (id, username, email, password hash, confirmed flag, timestamps)
- [ ] Rollback of the last migration works

### Area

database
```

### [DB2] Workflow, node and run tables

Labels: `feature`, `database`

```markdown
### Goal

Persist workflows, their nodes and every execution.

Depends on: [DB1]

### Acceptance criteria

- [ ] Tables for workflows, nodes (type, params, position, branch), runs and node results
- [ ] Number of nodes per workflow is not capped by the schema
- [ ] Hook state table storing processed occurrence ids per workflow
- [ ] Schema description committed in docs

### Area

database
```

### [API1] Serve OpenAPI description, Swagger UI and error format

Labels: `feature`, `backend`

```markdown
### Goal

Expose the OpenAPI spec as the contract between clients and server.

### Acceptance criteria

- [ ] OpenAPI file served by the server (e.g. `/openapi.json`)
- [ ] Swagger UI (or equivalent) reachable on the server
- [ ] One shared error response schema, used by a global error handler
- [ ] Request body validation middleware returns that error schema

### Area

backend
```

### [AUTH1] Register endpoint with password hashing

Labels: `feature`, `backend`

```markdown
### Goal

Users create a local account.

Depends on: [DB1], [API1]

### Acceptance criteria

- [ ] `POST /auth/register` with username, email, password
- [ ] Passwords hashed with argon2 or bcrypt, never logged
- [ ] Duplicate username / email rejected with a clear error
- [ ] Documented in OpenAPI, tested

### Area

backend
```

### [AUTH2] Login, logout and auth middleware

Labels: `feature`, `backend`

```markdown
### Goal

Authenticate local users and protect private endpoints.

Depends on: [AUTH1]

### Acceptance criteria

- [ ] `POST /auth/login` and logout
- [ ] Middleware rejects unauthenticated requests with 401
- [ ] `GET /me` returns the current user
- [ ] Token / session strategy documented, tests for valid, invalid and expired credentials

### Area

backend
```

### [SVC1] Node interface and service registry

Labels: `feature`, `backend`

```markdown
### Goal

One registry declares Services, Actions and REActions; every node type implements the same interface.

Depends on: [API1]

### Acceptance criteria

- [ ] Common node interface: declared params, declared published keys, validate(), execute()
- [ ] Services, Actions and REActions registered at start-up in a single registry
- [ ] Engine code contains no service-specific logic
- [ ] Interface documented in code comments

### Area

backend
```

### [SVC2] about.json discovery endpoint

Labels: `feature`, `backend`

```markdown
### Goal

Clients discover services, Actions and REActions without hard-coding them.

Depends on: [SVC1]

### Acceptance criteria

- [ ] `GET /about.json` built from the registry (no second catalogue)
- [ ] Returns identifiers, descriptions, parameters and published keys
- [ ] Schema documented and versioned
- [ ] Documented in OpenAPI

### Area

backend
```

### [WF1] Workflow structure validation on save

Labels: `feature`, `backend`

```markdown
### Goal

Reject structurally invalid workflows when they are saved.

Depends on: [DB2], [SVC1]

### Acceptance criteria

- [ ] Linear chain, at most one condition, two branches that terminate and never merge, no nesting
- [ ] Workflows without condition or with a single reaction are valid
- [ ] Data model does not cap the number of reactions
- [ ] Group decisions (e.g. empty branch) documented and enforced
- [ ] Unit tests for valid and invalid shapes

### Area

backend
```

### [WF2] Key path reference validation on save

Labels: `feature`, `backend`

```markdown
### Goal

References like `{{ trigger.subject }}` must point to keys declared by an earlier node.

Depends on: [WF1]

### Acceptance criteria

- [ ] Parser for `{{ node.key }}` references in node params
- [ ] Reference to an undeclared key or to a later node rejected on save, with the offending path
- [ ] Unit tests

### Area

backend
```

### [WF3] Workflow CRUD and enable / disable API

Labels: `feature`, `backend`

```markdown
### Goal

Authenticated users manage their own workflows.

Depends on: [WF2], [AUTH2]

### Acceptance criteria

- [ ] Create, read, update, delete scoped to the owner
- [ ] Enable / disable endpoint
- [ ] WF1 / WF2 validation errors returned with the shared error schema
- [ ] Documented in OpenAPI

### Area

backend
```

### [ENG1] Engine: run a linear chain and persist the run

Labels: `feature`, `backend`

```markdown
### Goal

Execute a workflow's nodes in order once its trigger fires.

Depends on: [WF1]

### Acceptance criteria

- [ ] Nodes executed in order through the common node interface
- [ ] Run and per-node results persisted (status, timing, output)
- [ ] A failing node stops the run as `failed` with its error stored

### Area

backend
```

### [ENG2] Block template: condition and branching

Labels: `feature`, `backend`

```markdown
### Goal

The condition is a block like the others and sends execution into one of the two branches.

Depends on: [ENG1]

### Acceptance criteria

- [ ] Condition implemented with the same block interface (params, validate, execute)
- [ ] Condition operators defined and documented (equals, contains, greater than...)
- [ ] Only the chosen branch executes
- [ ] Unit tests for both branches

### Area

backend
```

### [ENG3] Engine: runtime key path substitution

Labels: `feature`, `backend`

```markdown
### Goal

Pass data between nodes safely.

Depends on: [ENG1], [WF2]

### Acceptance criteria

- [ ] `{{ ... }}` replaced with values published by earlier nodes
- [ ] Substitution replaces data only, never evaluates user input as code
- [ ] Missing value at runtime handled by the documented rule
- [ ] Unit tests including an injection attempt like `{{ constructor }}`

### Area

backend
```

### [HOOK1] Background hook scheduler

Labels: `feature`, `backend`

```markdown
### Goal

Detect Actions without any client open.

Depends on: [ENG1]

### Acceptance criteria

- [ ] Scheduler runs inside the server (or a worker) and polls enabled workflows
- [ ] Polling interval configurable
- [ ] Scheduler resumes after a server restart

### Area

backend
```

### [HOOK2] Hook event deduplication

Labels: `feature`, `backend`

```markdown
### Goal

The same occurrence must never trigger a workflow twice.

Depends on: [HOOK1], [DB2]

### Acceptance criteria

- [ ] Each occurrence gets a stable identity stored in the hook state table
- [ ] A seen occurrence is skipped, also after a restart
- [ ] Strategy documented (ties into an ADR)

### Area

backend
```

### [BLK1] Block template: trigger (polling and webhook)

Labels: `feature`, `backend`

```markdown
### Goal

A new Action only plugs in its own logic: the template handles scheduling, cursors, deduplication and publishing keys.

Depends on: [SVC1], [HOOK2]

### Acceptance criteria

- [ ] Polling trigger base: a new Action implements only `fetch(since)` returning items with a stable id
- [ ] Webhook trigger base: a new Action implements only `verify(request)` and `parse(request)`
- [ ] Template stores the cursor and skips already seen ids (uses the hook state table)
- [ ] Published keys declared once and checked by the template
- [ ] Example: a dummy trigger written with each base in under 30 lines

### Area

backend
```

### [BLK2] Block template: reaction

Labels: `feature`, `backend`

```markdown
### Goal

A new REAction only plugs in `execute(params, ctx)`: params arrive already substituted and validated.

Depends on: [SVC1], [ENG3]

### Acceptance criteria

- [ ] Reaction base handles param validation, key path substitution, timeout and error mapping to a failed node
- [ ] Shared outbound HTTP client used by every reaction (where the SSRF guard will plug in)
- [ ] Output checked against the declared published keys
- [ ] Example: a dummy reaction written in under 30 lines

### Area

backend
```

### [SVC-WEBHOOK] Service: incoming webhook Action

Labels: `feature`, `backend`

```markdown
### Goal

Developers trigger a workflow from any tool that can send a webhook (GitHub, CI, scripts).

Depends on: [BLK1]

### Acceptance criteria

- [ ] Per-workflow secret URL receives POST requests
- [ ] Body and headers published as declared keys
- [ ] Unknown or disabled workflow returns 404
- [ ] Built on the webhook trigger template

### Area

backend
```

### [SVC-HTTP] Service: HTTP request REAction

Labels: `feature`, `backend`

```markdown
### Goal

Call any URL from a workflow. This is also the SSRF attack surface.

Depends on: [BLK2]

### Acceptance criteria

- [ ] Params: URL, method, headers, body (all support key paths)
- [ ] Publishes status code and response body
- [ ] Errors end the node as failed
- [ ] Built on the reaction template

### Area

backend
```

### [SVC-DISCORD] Service: Discord send message REAction

Labels: `feature`, `backend`

```markdown
### Goal

Notify a Discord channel.

Depends on: [BLK2]

### Acceptance criteria

- [ ] REAction: send a message through a channel webhook URL
- [ ] Message text supports key paths
- [ ] Publishes the sent message id
- [ ] Built on the reaction template

### Area

backend
```

### [WEB1] Web: app shell, routing and API client

Labels: `feature`, `frontend`

```markdown
### Goal

Base for every screen: routing, API client, auth state.

Depends on: [AUTH2]

### Acceptance criteria

- [ ] Router with public and private routes
- [ ] API client with server URL from env and shared error handling
- [ ] Auth token stored and attached to requests, logout clears it

### Area

frontend
```

### [WEB2] Web: register and login pages

Labels: `feature`, `frontend`

```markdown
### Goal

Users create an account and log in from the browser.

Depends on: [WEB1]

### Acceptance criteria

- [ ] Register and login forms with validation errors from the API
- [ ] Redirect to the workflow list after login

### Area

frontend
```

### [WEB3] Web: workflow list page

Labels: `feature`, `frontend`

```markdown
### Goal

See, open, enable / disable and delete workflows.

Depends on: [WEB1], [WF3]

### Acceptance criteria

- [ ] List of the user's workflows with enabled state
- [ ] Enable / disable toggle and delete
- [ ] Button to create a new workflow

### Area

frontend
```

### [WEB4] Web builder: trigger and reactions

Labels: `feature`, `frontend`

```markdown
### Goal

Pick a trigger and add reactions, with params rendered from about.json.

Depends on: [WEB3], [SVC2]

### Acceptance criteria

- [ ] Choose a trigger Action and add, remove, reorder reactions
- [ ] Param forms generated from about.json definitions
- [ ] Save calls the API and shows validation errors
- [ ] Builder form choice (list of steps / canvas / wizard) justified in docs

### Area

frontend
```

### [WEB5] Web builder: condition node and branches

Labels: `feature`, `frontend`

```markdown
### Goal

Add one condition and fill its two branches.

Depends on: [WEB4]

### Acceptance criteria

- [ ] Add / remove a single condition
- [ ] Edit operator and operands
- [ ] Add reactions to each branch

### Area

frontend
```

### [WEB6] Web builder: key path picker

Labels: `feature`, `frontend`

```markdown
### Goal

Insert data from earlier nodes without typing paths by hand.

Depends on: [WEB4]

### Acceptance criteria

- [ ] Picker lists only keys declared by earlier nodes
- [ ] Inserts `{{ node.key }}` into the focused field

### Area

frontend
```

### [DEMO-MVP] MVP demo workflow end to end

Labels: `feature`, `backend`

```markdown
### Goal

Prove the M2 requirement: a trigger, one condition and at least two reactions running end to end.

Depends on: [SVC-WEBHOOK], [SVC-HTTP], [SVC-DISCORD], [WEB5], [WEB6], [ENG2], [ENG3]

### Acceptance criteria

- [ ] Example: incoming webhook (e.g. GitHub push) -> condition (branch is main) -> Discord message + HTTP request
- [ ] Runs from the hook with no client open
- [ ] Reproducible steps written in docs, fallback recording kept

### Area

backend
```

### [TEST1] Backend test setup and core tests

Labels: `chore`, `backend`

```markdown
### Goal

Important behaviors are covered and CI runs them on every contribution.

Depends on: [WF2], [ENG2]

### Acceptance criteria

- [ ] Test runner configured in the backend workspace
- [ ] Tests for auth, workflow validation, branching and substitution
- [ ] CI runs lint, tests and build and fails visibly

### Area

backend
```

### [DOC1] First technical documentation of the core architecture

Labels: `docs`

```markdown
### Goal

Explain the core architecture for M2.

Depends on: [ENG2], [HOOK2]

### Acceptance criteria

- [ ] Workflow model and failure semantics
- [ ] Persistence model and key data structures
- [ ] Hook strategy and deduplication
- [ ] Commands and endpoints to run the stack

### Area

docs
```

### [PLAN2] Updated plan and analysis of changes

Labels: `docs`

```markdown
### Goal

Confront the plan with reality at M2.

### Acceptance criteria

- [ ] Updated task breakdown
- [ ] Written analysis of each meaningful change: evidence, cost, decision
- [ ] Feature selection confirmed or revised (last chance)

### Area

docs
```

### [HEALTH1] SYS-HEALTH: database check with bounded timeout

Labels: `feature`, `backend`

```markdown
### Goal

Extend `/health` into a per-dependency report, starting with the database.

Depends on: [DB1]

### Acceptance criteria

- [ ] JSON response with one entry per dependency, database first
- [ ] Database down returns a failing HTTP status and names the database
- [ ] Each check bounded so the endpoint answers within 1 second
- [ ] No secret, connection string or stack trace in the response

### Area

backend
```

### [ADR1] ENG-ADR: template and workflow engine record

Labels: `docs`

```markdown
### Goal

Start recording the reasons behind architecture choices.

### Acceptance criteria

- [ ] ADR template: context, alternatives, decision, consequences, date, status, why it deserved a record
- [ ] ADR on the workflow engine
- [ ] ADR on hook deduplication
- [ ] Rejected options rejected for this project, not declared universally bad

### Area

docs
```

### [SEC1] SYS-SECRETS: complete .env.example and env-only secrets

Labels: `chore`, `docker`

```markdown
### Goal

Every secret reaches containers through the environment, documented in a complete example file.

### Acceptance criteria

- [ ] `.env.example` lists every required variable with description and harmless placeholder
- [ ] Fresh clone + copied example file starts a running product (procedure in README)
- [ ] No secret in committed files or baked into images (Dockerfiles checked)

### Area

ci
```

### [SSRF1] SEC-SSRF: demonstrate the attack before protection

Labels: `docs`, `backend`

```markdown
### Goal

Show what an unprotected HTTP REAction can reach, on a target we control.

Depends on: [SVC-HTTP]

### Acceptance criteria

- [ ] Attack against an internal target we control reproduced and recorded
- [ ] Potential impact stated
- [ ] Evidence note started from the provided security template

### Area

docs
```

## M3 - Final (61 issues)

### [AUTH3] Account confirmation

Labels: `feature`, `backend`

```markdown
### Goal

Users confirm their account before they can log in.

Depends on: [AUTH2], [WEB2]

### Acceptance criteria

- [ ] Confirmation link or code sent on registration
- [ ] Unconfirmed accounts cannot log in, with a clear error
- [ ] Resend confirmation endpoint
- [ ] Web confirmation page

### Area

backend
```

### [AUTH4] OIDC login and identity linking

Labels: `feature`, `backend`

```markdown
### Goal

Log in through an external OpenID Connect provider.

Depends on: [AUTH2], [WEB2]

### Acceptance criteria

- [ ] OIDC flow with at least one provider, state and nonce validated
- [ ] External identity linked to a local user; linking rules documented
- [ ] Documented in OpenAPI
- [ ] Web: OIDC button on the login page and callback page

### Area

backend
```

### [OAUTH1] OAuth2 service connect and callback flow

Labels: `feature`, `backend`

```markdown
### Goal

Users subscribe to a service through its OAuth2 flow.

Depends on: [SVC1], [AUTH2]

### Acceptance criteria

- [ ] Generic connect / callback endpoints reusable by every OAuth2 service
- [ ] state validated on callback
- [ ] Delegated tokens stored per user and service, never returned to clients

### Area

backend
```

### [OAUTH2] Token refresh, disconnect and lifecycle doc

Labels: `feature`, `backend`

```markdown
### Goal

Delegated credentials stay usable for unattended hooks.

Depends on: [OAUTH1]

### Acceptance criteria

- [ ] Expired access tokens refreshed before use
- [ ] Disconnect deletes stored tokens (and revokes them when the provider allows)
- [ ] Token lifecycle documented

### Area

backend
```

### [WEB8] Web: services page

Labels: `feature`, `frontend`

```markdown
### Goal

See available services and connect / disconnect them.

Depends on: [OAUTH1], [WEB1]

### Acceptance criteria

- [ ] Catalogue read from about.json, nothing hard-coded
- [ ] Connect / disconnect OAuth2 services, connected state visible

### Area

frontend
```

### [BLK3] Block template: OAuth2 service

Labels: `feature`, `backend`

```markdown
### Goal

A new OAuth2 service is mostly configuration: URLs, scopes and its blocks.

Depends on: [OAUTH2], [BLK1], [BLK2]

### Acceptance criteria

- [ ] Service base declares auth URL, token URL and scopes; connect / callback / refresh come for free
- [ ] Blocks of that service receive an authenticated client that refreshes tokens itself
- [ ] Used by every OAuth2 service below

### Area

backend
```

### [BLK4] Block scaffold command and shared block contract tests

Labels: `chore`, `backend`

```markdown
### Goal

Adding a block is a generated skeleton plus logic, and one shared test suite proves it plugs in correctly.

Depends on: [BLK1], [BLK2]

### Acceptance criteria

- [ ] `npm run new:block` generates trigger / reaction files and their registration
- [ ] Shared contract tests every block must pass: declared keys, param validation, publishes only declared keys
- [ ] New Action or REAction appears in about.json with no other change
- [ ] Used as the HOWTOCONTRIBUTE.md procedure

### Area

backend
```

### [SVC-TIMER] Service: Timer

Labels: `feature`, `backend`

```markdown
### Goal

Scheduled automations (daily report, reminders).

Depends on: [BLK1]

### Acceptance criteria

- [ ] Action: every N minutes
- [ ] Action: at a given date / time
- [ ] Published keys declared
- [ ] Built on the polling trigger template

### Area

backend
```

### [SVC-GH1] Service: GitHub Actions (new issue, new PR)

Labels: `feature`, `backend`

```markdown
### Goal

React to activity on a repository.

Depends on: [BLK3]

### Acceptance criteria

- [ ] OAuth2 subscription
- [ ] Action: new issue on a chosen repo
- [ ] Action: new pull request on a chosen repo
- [ ] Published keys declared

### Area

backend
```

### [SVC-GH2] Service: GitHub REActions (create issue, comment)

Labels: `feature`, `backend`

```markdown
### Goal

Act on a repository from a workflow.

Depends on: [SVC-GH1]

### Acceptance criteria

- [ ] REAction: create an issue
- [ ] REAction: comment on an issue or PR
- [ ] Published keys declared

### Area

backend
```

### [SVC-DISCORD2] Service: Discord Action (new message)

Labels: `feature`, `backend`

```markdown
### Goal

Make Discord a full service with an Action.

Depends on: [SVC-DISCORD], [BLK3]

### Acceptance criteria

- [ ] Action: new message in a channel (bot or OAuth2)
- [ ] Published keys declared

### Area

backend
```

### [SVC-GOOGLE] Service: Gmail (new mail, send mail)

Labels: `feature`, `backend`

```markdown
### Goal

Mail automations.

Depends on: [BLK3]

### Acceptance criteria

- [ ] OAuth2 subscription
- [ ] Action: new mail matching a filter
- [ ] REAction: send a mail
- [ ] Published keys declared

### Area

backend
```

### [SVC-EXTRA] Service: one more OAuth2 service (to choose)

Labels: `feature`, `backend`

```markdown
### Goal

Reach S >= 1 + M with half OAuth2 and A + R >= 2M + 2 with a service the team actually uses (e.g. Notion, GitLab, Spotify).

Depends on: [BLK3]

### Acceptance criteria

- [ ] Service chosen with a concrete use case written down
- [ ] At least one Action and one REAction
- [ ] Counts S, A, R re-checked against the formula

### Area

backend
```

### [PROJ1] Projects: group workflows by project (API)

Labels: `feature`, `backend`

```markdown
### Goal

Developers organise their automations per project.

Depends on: [WF3]

### Acceptance criteria

- [ ] Project table and CRUD API scoped to the owner
- [ ] Each workflow belongs to a project
- [ ] Documented in OpenAPI

### Area

backend
```

### [PROJ2] Projects: web UI

Labels: `feature`, `frontend`

```markdown
### Goal

Switch between projects and see their workflows.

Depends on: [PROJ1], [WEB3]

### Acceptance criteria

- [ ] Project list, create, rename, delete
- [ ] Workflow list filtered by the selected project

### Area

frontend
```

### [TPL1] Ready-made automations catalogue (API)

Labels: `feature`, `backend`

```markdown
### Goal

Users can start from a list of pre-existing automations instead of building from scratch.

Depends on: [PROJ1], [OAUTH1]

### Acceptance criteria

- [ ] Server-side list of ready-made workflows with title, description and required services
- [ ] Endpoint creates a workflow from one, in the chosen project
- [ ] Missing service subscription reported by name

### Area

backend
```

### [TPL2] Ready-made automations gallery (web)

Labels: `feature`, `frontend`

```markdown
### Goal

Browse and use ready-made automations.

Depends on: [TPL1], [WEB4]

### Acceptance criteria

- [ ] Gallery page with search
- [ ] "Use this" opens the builder pre-filled

### Area

frontend
```

### [ENG4] Run history API

Labels: `feature`, `backend`

```markdown
### Goal

Clients show what workflows did.

Depends on: [ENG1]

### Acceptance criteria

- [ ] List runs per workflow with status and timing
- [ ] Run detail with per-node results
- [ ] Documented in OpenAPI

### Area

backend
```

### [WEB9] Web: run history page

Labels: `feature`, `frontend`

```markdown
### Goal

See what a workflow did and why it failed.

Depends on: [ENG4], [WEB3]

### Acceptance criteria

- [ ] Runs list per workflow
- [ ] Run detail with node outputs and errors

### Area

frontend
```

### [DEMO4] Meaningful workflow with at least four reaction nodes

Labels: `feature`, `backend`

```markdown
### Goal

Demonstrate the engine on a real workflow with 4+ reactions.

Depends on: [SVC-GH2], [SVC-GOOGLE]

### Acceptance criteria

- [ ] Workflow with 4+ reaction nodes saves time on a real use case
- [ ] Runs end to end from a hook
- [ ] Scripted demo steps and fallback recording

### Area

backend
```

### [MOB1] Mobile: Android scaffold, server address and APK build

Labels: `feature`, `frontend`

```markdown
### Goal

Start the Android client and ship its APK through Docker Compose.

Depends on: [AUTH2]

### Acceptance criteria

- [ ] App builds and installs on Android
- [ ] Server address configurable in the app
- [ ] Docker Compose produces the installable APK, command documented

### Area

frontend
```

### [MOB2] Mobile: register and login

Labels: `feature`, `frontend`

```markdown
### Goal

Authenticate from the phone.

Depends on: [MOB1]

### Acceptance criteria

- [ ] Register and login screens
- [ ] Token stored securely, logout

### Area

frontend
```

### [MOB3] Mobile: workflows, toggle and run history

Labels: `feature`, `frontend`

```markdown
### Goal

Monitor workflows from the phone (no building).

Depends on: [MOB2], [PROJ1], [ENG4]

### Acceptance criteria

- [ ] List workflows grouped by project
- [ ] Enable / disable toggle
- [ ] Run history: runs list and run detail

### Area

frontend
```

### [MOB5] Mobile: services page

Labels: `feature`, `frontend`

```markdown
### Goal

Connect services from the phone.

Depends on: [MOB2], [OAUTH1]

### Acceptance criteria

- [ ] Services from about.json
- [ ] Connect / disconnect OAuth2 services

### Area

frontend
```

### [MOB6] Mobile: i18n with two languages

Labels: `feature`, `frontend`

```markdown
### Goal

Two languages on the whole mobile main flow.

Depends on: [MOB5]

### Acceptance criteria

- [ ] i18n library set up
- [ ] Every main-flow screen translated, language switch

### Area

frontend
```

### [WEB10] Web: i18n with two languages

Labels: `feature`, `frontend`

```markdown
### Goal

Two languages on the whole main flow, from registration to creating an AREA.

Depends on: [WEB6]

### Acceptance criteria

- [ ] i18n library set up with a language switcher
- [ ] Every main-flow screen translated, no hard-coded strings left

### Area

frontend
```

### [A11Y1] Web: WCAG AA audit and fixes

Labels: `feature`, `frontend`

```markdown
### Goal

Web client meets WCAG AA.

Depends on: [WEB9], [WEB8]

### Acceptance criteria

- [ ] Audit with named tool(s) on listed screens
- [ ] Issues fixed, remaining ones explained

### Area

frontend
```

### [A11Y2] Mobile: WCAG AA audit and fixes

Labels: `feature`, `frontend`

```markdown
### Goal

Mobile client meets WCAG AA.

Depends on: [MOB6]

### Acceptance criteria

- [ ] Audit with named tool(s) on listed screens
- [ ] Issues fixed, remaining ones explained

### Area

frontend
```

### [A11Y3] Accessibility audit report

Labels: `docs`

```markdown
### Goal

Committed report for both clients.

Depends on: [A11Y1], [A11Y2]

### Acceptance criteria

- [ ] What was measured, with which tool, on which screens
- [ ] What was fixed and what was left unfixed and why

### Area

docs
```

### [WEB11] Web: responsive layout and visual consistency

Labels: `feature`, `frontend`

```markdown
### Goal

Clients are responsive, consistent and intuitive.

Depends on: [WEB9]

### Acceptance criteria

- [ ] Works on mobile and desktop widths
- [ ] Shared components and styles
- [ ] Navigation reviewed by someone outside the feature

### Area

frontend
```

### [AINODE1] AI-NODE: model provider interface and deterministic implementation

Labels: `feature`, `backend`

```markdown
### Goal

Use a language model without the engine depending on one provider.

Depends on: [ENG1]

### Acceptance criteria

- [ ] Provider interface (input, output, limits)
- [ ] Deterministic implementation: same input gives same output, nothing leaves the machine
- [ ] Shared with AI-GUARD so it counts once

### Area

backend
```

### [AINODE2] AI-NODE: real provider implementation and config switch

Labels: `feature`, `backend`

```markdown
### Goal

Plug a real model behind the same interface.

Depends on: [AINODE1]

### Acceptance criteria

- [ ] One real provider implemented
- [ ] Switching real / deterministic is configuration only
- [ ] API key read from the environment, never logged

### Area

backend
```

### [AINODE3] AI-NODE: AI node type with per-instance declared keys

Labels: `feature`, `backend`

```markdown
### Goal

AI node participates in the ordinary workflow and key path mechanism.

Depends on: [AINODE1], [BLK2]

### Acceptance criteria

- [ ] AI node registered like any node
- [ ] Published keys declared per instance; a key path to an undeclared key refused on save
- [ ] Two use cases with declared input / output shapes and user stories
- [ ] Same workflow run twice in deterministic mode gives the same output
- [ ] Built on the reaction template

### Area

backend
```

### [AINODE4] AI-NODE: quota, timeout and size limits

Labels: `feature`, `backend`

```markdown
### Goal

Bound the cost of model calls.

Depends on: [AINODE3]

### Acceptance criteria

- [ ] Quota, timeout and input size limits documented and configurable
- [ ] Each limit demonstrated with what the user sees when reached

### Area

backend
```

### [AINODE5] AI-NODE: response cache and dry run

Labels: `feature`, `backend`

```markdown
### Goal

Avoid paying twice and allow inspection before sending.

Depends on: [AINODE3]

### Acceptance criteria

- [ ] Identical repeated work served without a second outbound call
- [ ] Dry run shows exactly what would be requested without sending it

### Area

backend
```

### [AINODE6] Web builder: AI node configuration

Labels: `feature`, `frontend`

```markdown
### Goal

Configure an AI node and its declared output keys from the builder.

Depends on: [AINODE5], [WEB6]

### Acceptance criteria

- [ ] Pick the use case, edit the prompt inputs with key paths
- [ ] Declare output keys so later nodes can reference them
- [ ] Dry run button shows the outgoing request

### Area

frontend
```

### [GUARD1] AI-GUARD: personal data redaction with fixed categories

Labels: `feature`, `backend`

```markdown
### Goal

Employee names and other personal data never reach the model provider.

Depends on: [AINODE1], [AINODE5]

### Acceptance criteria

- [ ] Fixed, documented list of personal data categories in node configuration
- [ ] Identifiers replaced by placeholders before the outbound request
- [ ] Outbound request readable by the evaluator before it leaves; three planted identifiers absent

### Area

backend
```

### [GUARD2] AI-GUARD: restore identifiers byte for byte

Labels: `feature`, `backend`

```markdown
### Goal

The node output gets the real values back.

Depends on: [GUARD1]

### Acceptance criteria

- [ ] Placeholders mapped back to the original identifiers in the node output
- [ ] Byte-for-byte equality tested on the pass-through implementation

### Area

backend
```

### [GUARD3] AI-GUARD: third-party content boundary and blocked attempts log

Labels: `feature`, `backend`

```markdown
### Goal

Text written outside the company never acts as an instruction.

Depends on: [AINODE3]

### Acceptance criteria

- [ ] Third-party content always placed on the data side of the boundary
- [ ] Declared keys cannot be altered by injected content
- [ ] Boundary explained in docs so the evaluator can follow one payload
- [ ] Blocked attempts recorded with date and originating AREA, readable by an operator

### Area

backend
```

### [GUARD5] AI-GUARD: attack corpus and runner command

Labels: `feature`, `backend`

```markdown
### Goal

Prove the defense against a committed set of attacks.

Depends on: [GUARD2], [GUARD3]

### Acceptance criteria

- [ ] Corpus of 20+ payloads, each stating the effect it attempts
- [ ] One command runs the corpus and reports per payload: keys unchanged, effect did not happen
- [ ] Runs with no model called

### Area

backend
```

### [REV1] AI-REVIEW: review node suspends the run

Labels: `feature`, `backend`

```markdown
### Goal

A human approves before the chain continues.

Depends on: [BLK2], [DB2]

### Acceptance criteria

- [ ] Review node suspends the run; nothing after it executes
- [ ] Suspended state persisted and survives a server restart
- [ ] No model call; demonstrated on a chain producing a constant
- [ ] Built on the block interface like any node

### Area

backend
```

### [REV2] AI-REVIEW: approve, edit and reject API

Labels: `feature`, `backend`

```markdown
### Goal

Reviewers act on a suspended run.

Depends on: [REV1]

### Acceptance criteria

- [ ] List pending reviews with the value produced before them
- [ ] Approve resumes the chain; an edited value is what later nodes receive via key paths
- [ ] Reject ends the run as `rejected`, distinct from `failed`
- [ ] Documented in OpenAPI

### Area

backend
```

### [REV3] AI-REVIEW: timeout to terminal state

Labels: `feature`, `backend`

```markdown
### Goal

Know what happens when nobody answers.

Depends on: [REV1]

### Acceptance criteria

- [ ] Delay and terminal state configurable per node
- [ ] Unanswered review reaches the terminal state after the delay (1 minute in demo), also across a restart

### Area

backend
```

### [REV4] AI-REVIEW: web pending reviews page

Labels: `feature`, `frontend`

```markdown
### Goal

Reviewers approve, edit or reject from the browser.

Depends on: [REV2], [WEB1]

### Acceptance criteria

- [ ] Pending reviews listed with the produced value
- [ ] Approve, edit then approve, reject

### Area

frontend
```

### [REV5] AI-REVIEW: mobile pending reviews list (read only)

Labels: `feature`, `frontend`

```markdown
### Goal

Mobile lists pending reviews; acting stays web only.

Depends on: [REV2], [MOB2]

### Acceptance criteria

- [ ] Pending reviews listed in the app
- [ ] No approve / reject action on mobile

### Area

frontend
```

### [SSRF2] SEC-SSRF: block private, loopback and reserved ranges

Labels: `feature`, `backend`

```markdown
### Goal

User-supplied addresses cannot reach internal targets.

Depends on: [SSRF1]

### Acceptance criteria

- [ ] Private, loopback, link-local and reserved IPv4 / IPv6 ranges rejected
- [ ] Scheme allow list documented and enforced
- [ ] Evaluator can try at least three blocked addresses

### Area

backend
```

### [SSRF3] SEC-SSRF: DNS rebinding protection

Labels: `feature`, `backend`

```markdown
### Goal

A host resolving differently at check and connect time is blocked.

Depends on: [SSRF2]

### Acceptance criteria

- [ ] Connection made to the IP that was checked
- [ ] Mechanism and its limits documented

### Area

backend
```

### [SSRF4] SEC-SSRF: redirects, timeout and size limit

Labels: `feature`, `backend`

```markdown
### Goal

Outbound calls stay bounded.

Depends on: [SSRF2]

### Acceptance criteria

- [ ] Redirects not followed, or revalidated with the same rules (choice documented)
- [ ] Stated timeout and max response size; slow or oversized target stopped

### Area

backend
```

### [SSRF5] SEC-SSRF: blocked call log and evidence note

Labels: `docs`, `backend`

```markdown
### Goal

Operators can inspect blocked calls and the protection is proven.

Depends on: [SSRF3], [SSRF4]

### Acceptance criteria

- [ ] Blocked call leaves an operator-readable record
- [ ] Evidence note: scenario, reproduction, observation, protection and location, result, limitations

### Area

docs
```

### [SEC2] SYS-SECRETS: secret scanning in CI over full history

Labels: `ci`

```markdown
### Goal

Prove secrets do not leak through the source or its history.

### Acceptance criteria

- [ ] Secret scanner (e.g. gitleaks) runs on every PR
- [ ] Full-history scan clean, or every historical secret documented as revoked with proof

### Area

ci
```

### [SEC3] SYS-SECRETS: no secrets in logs

Labels: `feature`, `backend`

```markdown
### Goal

Prove secrets never appear in service logs.

Depends on: [SEC1]

### Acceptance criteria

- [ ] Logger redacts tokens, passwords and connection strings
- [ ] Script greps the logs of a full AREA run for known secret values and finds none

### Area

backend
```

### [HEALTH2] SYS-HEALTH: hook scheduler and auth provider checks

Labels: `feature`, `backend`

```markdown
### Goal

Health report covers every required dependency.

Depends on: [HEALTH1], [HOOK1], [AUTH4]

### Acceptance criteria

- [ ] Hook scheduler liveness reported
- [ ] Third-party authentication providers reported
- [ ] Docker Compose healthchecks use the endpoint

### Area

backend
```

### [ADR2] ENG-ADR: final records and defense rehearsal

Labels: `docs`

```markdown
### Goal

Records reflect the final product and anyone can defend a rejected option.

Depends on: [ADR1]

### Acceptance criteria

- [ ] At least one more ADR (persistence, token storage or AI provider abstraction)
- [ ] Superseded records updated with status and link to replacement
- [ ] Each member rehearsed: what the product looks like under a rejected option

### Area

docs
```

### [TEST2] OpenAPI contract tests

Labels: `chore`, `backend`

```markdown
### Goal

A test fails when implementation and OpenAPI description disagree.

Depends on: [TEST1]

### Acceptance criteria

- [ ] Responses validated against the spec, error responses included
- [ ] Every endpoint the clients call covered, runs in CI

### Area

backend
```

### [TEST3] Functional tests for the main flow

Labels: `chore`, `backend`

```markdown
### Goal

Success and failure paths from registration to a running AREA.

Depends on: [TEST1], [ENG4]

### Acceptance criteria

- [ ] Register, login, create workflow, trigger, check run
- [ ] Failure paths: expired token, unreachable service, invalid workflow

### Area

backend
```

### [TEST4] Web client tests

Labels: `chore`, `frontend`

```markdown
### Goal

Cover important UI behavior.

Depends on: [WEB6]

### Acceptance criteria

- [ ] Test runner set up in the frontend workspace
- [ ] Tests for login and builder validation, run in CI

### Area

frontend
```

### [CD1] Automatic deployment without manual steps

Labels: `ci`

```markdown
### Goal

Deploy the product from CI on merge to main.

Depends on: [MOB1]

### Acceptance criteria

- [ ] Deployment triggered automatically
- [ ] APK artifact produced by the pipeline
- [ ] No manual step needed

### Area

ci
```

### [DOC2] HOWTOCONTRIBUTE.md

Labels: `docs`

```markdown
### Goal

Explain how to add Services, Actions, REActions and node types.

Depends on: [BLK4]

### Acceptance criteria

- [ ] Step by step procedure someone else can follow
- [ ] Covers each block template, the scaffold command, contract tests and about.json

### Area

docs
```

### [DOC3] Final README and technical documentation

Labels: `docs`

```markdown
### Goal

Docs let anyone build, run and take over the product.

Depends on: [DOC1]

### Acceptance criteria

- [ ] README: setup, operation, public API, commands and resulting endpoints/artifacts
- [ ] Workflow model, failure semantics and persistence model up to date
- [ ] Each selected feature: where each acceptance criterion can be observed

### Area

docs
```

### [DOC4] Final plan and post-mortem

Labels: `docs`

```markdown
### Goal

Close the project honestly.

### Acceptance criteria

- [ ] Final planning artifacts reflect what happened
- [ ] Post-mortem: successes, failures, changes, evidence, failed experiments, what we would do differently

### Area

docs
```

### [DOC5] Presentation, demo script and fallback recordings

Labels: `docs`

```markdown
### Goal

Defend the product live.

Depends on: [DEMO4]

### Acceptance criteria

- [ ] Slides and live demo script
- [ ] Fallback recordings for demos relying on third parties
- [ ] Each member's architecture decision to defend

### Area

docs
```
