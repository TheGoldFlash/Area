# AREA issue drafts

Grouped by milestone. Each issue has a short ref like `[DB1]`; the script swaps refs for real issue numbers in "Depends on" lines.

Labels used: `feature`, `docs`, `ci`, `chore` + `backend`, `frontend`, `database`, `docker`. Mobile issues use `frontend` (no mobile label exists).

Sizes: **S** = up to a day, **M** = 2-3 days, **L** = most of a week, **XL** = a week or more.

## Stack used in these issues

| Part         | Decided (in repo / tech doc)                     | Proposed in these issues (confirm in an ADR)                                                       |
| ------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Server       | Node.js 22, Express 5 (JS, ESM)                  | `knex` + `pg`, `zod`, `argon2`, `jose`, `openid-client`, `pg-boss`, `undici`, `pino`, `nodemailer` |
| API contract | OpenAPI                                          | `openapi.yaml` spec-first, `swagger-ui-express`, `express-openapi-validator`                       |
| Web          | React 19 + Vite + TypeScript, React Flow         | `react-router`, `@tanstack/react-query`, `react-hook-form`, `i18next`, `@axe-core/react`           |
| Database     | PostgreSQL 16 (JSONB)                            | Knex migrations, JSONB workflow definitions                                                        |
| Mobile       | Android (stack not chosen yet)                   | React Native + Expo                                                                                |
| Tests / CI   | ESLint, Prettier, GitHub Actions, Docker Compose | `vitest`, `supertest`, `@testing-library/react`, `gitleaks`                                        |
| AI           | (not chosen)                                     | `@anthropic-ai/sdk`, model set by `AI_MODEL` (default `claude-opus-5-5`)                           |

## M1 - Plan (4 issues: 1 S, 3 M)

_Optional: M1 is already delivered, so only create these if you want the plan work tracked as closed issues._

### [P1] Tech selection: back-end

Labels: `docs` · Size: **M**

```markdown
### Goal

**What:** Fill the back-end matrix (Node.js vs Python vs Go) and write the conclusion in `docs/technology-recommendation.md`. Add a small Express 5 PoC that saves a workflow and runs it, so the score is backed by code.

**Why:** To pick the back-end that fits our project best: one the team can move fast in, with good libraries for OAuth, queues and OpenAPI, and that is easy to test. A small PoC shows how each option feels on our real problem instead of guessing.

### Acceptance criteria

- [ ] Document compares 2+ candidates on explicit criteria (perf, ecosystem, security, team skill, testability)
- [ ] Exploratory code (PoC) linked from the document
- [ ] Concise, justified final choice

### Area

docs
```

### [P2] Tech selection: front-end (web + mobile)

Labels: `docs` · Size: **M**

```markdown
### Goal

**What:** Fill the front-end matrix (React + Vite vs Vue) and record the Android choice. Add a React Flow (`@xyflow/react`) PoC that builds a 3-node graph and edits it with the keyboard.

**Why:** To pick the web and mobile stack that makes the builder easy to build and accessible. The builder is our hardest screen, so testing a graph editor early avoids discovering a blocker in week 4.

### Acceptance criteria

- [ ] Document compares 2+ candidates for web and for mobile, security included
- [ ] Exploratory code (PoC) linked from the document
- [ ] Concise, justified final choice

### Area

docs
```

### [P3] Tech selection: persistence

Labels: `docs` · Size: **M**

```markdown
### Goal

**What:** Fill the persistence matrix (PostgreSQL vs alternatives) and pick the DB access layer (Knex vs Drizzle vs raw `pg`). PoC: save a workflow as JSONB, record a run, reject a duplicate event with a unique constraint.

**Why:** To pick storage that fits workflows: flexible definitions, strong links between users, runs and tokens, and safe rejection of duplicate events. Testing these three things now tells us whether the database can carry the engine.

### Acceptance criteria

- [ ] Document compares 2+ candidates on explicit criteria, security included
- [ ] Exploratory code (PoC) linked from the document
- [ ] Concise, justified final choice

### Area

docs
```

### [P4] Additional features selection, ownership and PM method

Labels: `docs` · Size: **S**

```markdown
### Goal

**What:** Write `docs/feature-selection.md`: the 7 features, D = 12, one owner each, why each one teaches us something, each member's architecture question, and our method (Scrum-like 1-week sprints on GitHub Projects, issues + milestones, PR review).

**Why:** So everyone knows what they own and why, and the team agrees on how work is planned and reviewed. Clear owners avoid two people doing the same thing and nobody doing the hard part.

### Acceptance criteria

- [ ] Each feature has a learning rationale and a named owner
- [ ] D total shown against D >= 2*M
- [ ] Each member's significant architectural question is written down
- [ ] Project management method and tools are described and justified

### Area

docs
```

## M2 - MVP (29 issues: 15 S, 10 M, 3 L, 1 XL)

### [DB1] Migration tooling and users table

Labels: `feature`, `database` · Size: **S**

```markdown
### Goal

**What:** Add `knex` + `pg` to the backend workspace, a `knexfile.js` reading `DATABASE_URL`, and run `knex migrate:latest` at server start-up (before `app.listen`). First migration creates `users` (uuid id, username, email, password_hash, confirmed_at, created_at).

**Why:** So every schema change is a versioned file that runs the same way on every machine and in CI. Without migrations, teammates' databases drift and bugs depend on whose laptop runs the code.

### Acceptance criteria

- [ ] Migration tool chosen and wired into the backend workspace
- [ ] Migrations run automatically on `docker compose up`
- [ ] `users` table (id, username, email, password hash, confirmed flag, timestamps)
- [ ] Rollback of the last migration works

### Area

database
```

### [DB2] Workflow, node and run tables

Labels: `feature`, `database` · Size: **M**

```markdown
### Goal

**What:** Migration for `workflows` (owner, name, enabled, `definition` JSONB), `runs` (workflow, status, started/finished), `node_results` (run, node id, status, input/output JSONB, error) and `hook_events` with a UNIQUE (workflow_id, event_key).

**Why:** So workflows, runs and node results have a home. Storing the definition as JSON lets us add node types without new tables, and storing every run is what lets users and us see what happened and debug.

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

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Write the contract first in `backend/openapi.yaml` (OpenAPI 3.1). Serve it at `/openapi.json` and a browsable UI at `/docs` with `swagger-ui-express`. Validate requests with `express-openapi-validator` and send every error as `{ error: { code, message, details } }` from one Express error handler.

**Why:** So the web, the mobile app and the server agree on one contract written before the code. Validating requests from that file removes hand-written checks, and one error format means clients handle errors once.

### Acceptance criteria

- [ ] OpenAPI file served by the server (e.g. `/openapi.json`)
- [ ] Swagger UI (or equivalent) reachable on the server
- [ ] One shared error response schema, used by a global error handler
- [ ] Request body validation middleware returns that error schema

### Area

backend
```

### [AUTH1] Register endpoint with password hashing

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `POST /auth/register` in an `auth` router: validate the body, hash the password with `argon2` (argon2id), insert the user, return 201 without the hash.

**Why:** So people can create an account and own their automations. Hashing with argon2 means a leaked database does not leak passwords.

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

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `POST /auth/login` checks the hash and returns a short-lived JWT signed with `jose` (HS256, secret from `JWT_SECRET`). A `requireAuth` middleware reads `Authorization: Bearer`, sets `req.user`, and answers 401 otherwise. Add `GET /me`.

**Why:** So every request knows who the user is and private data stays private. A bearer token works the same for web and Android, so one auth system serves both clients.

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

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Create `backend/src/blocks/` with a `Block` contract: `id`, `kind` (trigger, reaction, condition), `params` and `publishes` described with `zod` schemas, `validate(params)` and `execute(ctx)`. A `registry.js` registers services and their blocks at start-up.

**Why:** So services, triggers and reactions are described in one place that the engine, the validator and the clients all read. Adding a service then never means editing the engine.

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

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `GET /about.json` maps the registry to JSON: services, their actions and reactions, with ids, descriptions, params (zod converted with `zod-to-json-schema`) and published keys. Version the format with a `schemaVersion` field.

**Why:** So clients build their screens from what the server offers instead of hard-coding it. A new trigger shows up in the builder without touching the web or mobile code.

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

Labels: `feature`, `backend` · Size: **L**

```markdown
### Goal

**What:** `validateWorkflow(definition)` in `backend/src/workflows/`: check node kinds, one trigger first, at most one condition, two branches that end the workflow, no nesting. Called on create and update, returns a list of errors with node ids.

**Why:** So a broken workflow is refused when the user saves it, with a clear message, instead of failing silently at 3 AM when the trigger fires.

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

### [WF3] Workflow CRUD and enable / disable API

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Express router `/workflows`: list, get, create, update, delete, and `PATCH /workflows/:id/enabled`, all filtered by `req.user.id`. Uses WF1 + WF2 before writing.

**Why:** So users can create, edit, delete and pause their automations. Every client screen about workflows depends on this API.

Depends on: [WF1], [AUTH2]

### Acceptance criteria

- [ ] Create, read, update, delete scoped to the owner
- [ ] Enable / disable endpoint
- [ ] Validation errors returned with the shared error schema (WF1 now, WF2 key path checks added in M3)
- [ ] Documented in OpenAPI

### Area

backend
```

### [ENG1] Engine: run a linear chain and persist the run

Labels: `feature`, `backend` · Size: **L**

```markdown
### Goal

**What:** `runWorkflow(workflow, triggerPayload)` in `backend/src/engine/`: create a `runs` row, call each block's `execute` in order, store each `node_results` row, mark the run `succeeded` or `failed` at the first error.

**Why:** This is what actually does the work for users: it runs each step in order and records the result. Recording each step is what lets users see where something failed.

Depends on: [WF1]

### Acceptance criteria

- [ ] Nodes executed in order through the common node interface
- [ ] Run and per-node results persisted (status, timing, output)
- [ ] A failing node stops the run as `failed` with its error stored

### Area

backend
```

### [ENG2] Block template: condition and branching

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** A `condition` block with params `{ left, operator, right }`, operators `equals`, `notEquals`, `contains`, `gt`, `lt`, `exists`, evaluated with plain JS comparisons. The engine follows `then` or `else` with the result.

**Why:** So users can automate decisions, like "only notify when the branch is main". Fixed operators instead of free expressions keep it safe and easy to show in the builder.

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

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** At run time replace `{{ node.key }}` with values from earlier node outputs, using own-property lookups only (no `eval`, no template engine, no prototype access). A missing value becomes an empty string or fails the node, as decided in the ADR.

**Why:** So a step can use data from earlier steps (the issue title, the mail subject). Doing it with plain lookups and no template engine means a malicious value can never run code on our server.

Depends on: [ENG1]

### Acceptance criteria

- [ ] `{{ ... }}` replaced with values published by earlier nodes
- [ ] Substitution replaces data only, never evaluates user input as code
- [ ] Missing value at runtime handled by the documented rule
- [ ] Unit tests including an injection attempt like `{{ constructor }}`

### Area

backend
```

### [HOOK2] Hook event deduplication

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** Before running a workflow, insert `(workflow_id, event_key)` into `hook_events` with `ON CONFLICT DO NOTHING` and only run when a row was inserted. `event_key` is the provider's id (issue id, message id, webhook delivery id).

**Why:** So users don't get the same notification ten times. Letting the database refuse duplicates makes it safe even after a restart or if two pollers run at once.

Depends on: [ENG1], [DB2]

### Acceptance criteria

- [ ] Each occurrence gets a stable identity stored in the hook state table
- [ ] A seen occurrence is skipped, also after a restart
- [ ] Strategy documented (ties into an ADR)

### Area

backend
```

### [BLK2] Block template: reaction

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `Reaction` base class: validates params with the block's zod schema, receives them already substituted, wraps `execute` with a timeout (`AbortSignal.timeout`), maps errors to a failed node and checks the output against `publishes`. Exposes a shared `http` client built on `undici`.

**Why:** So adding a new reaction means writing only its API call. Validation, timeouts and error handling come for free, and all outgoing calls go through one HTTP client we can secure in one place.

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

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `POST /hooks/:token` route plus a `webhook.received` trigger, written directly for the MVP (it moves onto `WebhookTrigger` with BLK1 in M3). Each workflow gets a random token (`crypto.randomBytes`); it publishes flat keys `event`, `ref`, `repository`, `sender` (read from GitHub payloads, empty otherwise) and `body` (raw JSON as text). The delivery id (`X-GitHub-Delivery`) is the event key.

**Why:** So developers can trigger an automation from anything that sends a webhook: GitHub, CI, a script. It needs no OAuth, which makes it the quickest useful trigger for the MVP.

Depends on: [SVC1], [HOOK2]

### Acceptance criteria

- [ ] Per-workflow secret URL receives POST requests
- [ ] Flat keys published and declared: `event`, `ref`, `repository`, `sender` (filled from GitHub payloads) and `body` (raw JSON as text)
- [ ] A key path like `{{ trigger.ref }}` passes save-time validation
- [ ] Unknown or disabled workflow returns 404
- [ ] Written directly for the MVP; moved onto the trigger template in M3 (BLK1)

### Area

backend
```

### [SVC-HTTP] Service: HTTP request REAction

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `http.request` reaction built on `Reaction`: params url, method, headers, body; publishes `status` and `body` (truncated). Uses the shared `undici` client. Until SSRF2, the client only allows hosts listed in `HTTP_ALLOWED_HOSTS` (e.g. our test status endpoint).

**Why:** So users can call APIs from a workflow (update a status page, ping a service). Limiting it to approved hosts until the SSRF protection exists means the MVP never ships an open door into our network.

Depends on: [BLK2]

### Acceptance criteria

- [ ] Params: URL, method, headers, body (all support key paths)
- [ ] Until the SSRF protection lands (M3), only hosts listed in `HTTP_ALLOWED_HOSTS` are reachable; any other host fails the node with a clear message
- [ ] Publishes status code and response body
- [ ] Errors end the node as failed
- [ ] Built on the reaction template

### Area

backend
```

### [SVC-DISCORD] Service: Discord send message REAction

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `discord.sendMessage` reaction: POST to a Discord channel webhook URL (given as a param) with `{ content }`. Publishes the message id.

**Why:** So workflows can notify a team where it already talks. A channel webhook needs no OAuth, so it works for the MVP right away.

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

Labels: `feature`, `frontend` · Size: **M**

```markdown
### Goal

**What:** Add `react-router` for routes, `@tanstack/react-query` for API calls, and one `api.ts` client that reads `VITE_API_URL`, attaches the token and turns error responses into one `ApiError` type. Token kept in memory + `localStorage`.

**Why:** So every web page shares routing, login state, data fetching and error handling. Doing this once avoids each page reinventing it slightly differently.

Depends on: [AUTH2]

### Acceptance criteria

- [ ] Router with public and private routes
- [ ] API client with server URL from env and shared error handling
- [ ] Auth token stored and attached to requests, logout clears it

### Area

frontend
```

### [WEB2] Web: register and login pages

Labels: `feature`, `frontend` · Size: **S**

```markdown
### Goal

**What:** Register and login pages with `react-hook-form` + `zod` for client checks, showing server errors under the right field.

**Why:** So users can sign up and log in from the browser, the entry point of the whole product.

Depends on: [WEB1]

### Acceptance criteria

- [ ] Register and login forms with validation errors from the API
- [ ] Redirect to the workflow list after login

### Area

frontend
```

### [WEB3] Web: workflow list page

Labels: `feature`, `frontend` · Size: **S**

```markdown
### Goal

**What:** Workflow list page with React Query: name, enabled toggle (`PATCH /workflows/:id/enabled`), delete with confirm, link to the builder.

**Why:** So users land somewhere useful after login: see their automations, switch them on or off, and open one to edit.

Depends on: [WEB1], [WF3]

### Acceptance criteria

- [ ] List of the user's workflows with enabled state
- [ ] Enable / disable toggle and delete
- [ ] Button to create a new workflow

### Area

frontend
```

### [WEB4] Web builder: trigger and reactions

Labels: `feature`, `frontend` · Size: **XL**

```markdown
### Goal

**What:** Builder page using React Flow (`@xyflow/react`) as chosen in the tech document: trigger node, reaction nodes, side panel with a param form generated from about.json (JSON Schema to form fields). Save calls WF3 and highlights nodes with errors.

**Why:** So users can build an automation visually without writing JSON. Generating the forms from the server catalogue means new triggers and reactions appear without frontend work.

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

Labels: `feature`, `frontend` · Size: **L**

```markdown
### Goal

**What:** Condition node type in React Flow with two output handles (`then`, `else`), operator dropdown, and reactions attachable to each branch. Prevent a second condition.

**Why:** So users can add a decision to their automation from the UI. Making invalid shapes impossible in the editor is friendlier than refusing them on save.

Depends on: [WEB4]

### Acceptance criteria

- [ ] Add / remove a single condition
- [ ] Edit operator and operands
- [ ] Add reactions to each branch

### Area

frontend
```

### [DEMO-MVP] MVP demo workflow end to end

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** Build and record the M2 demo: GitHub repo webhook → condition `{{ trigger.ref }} equals refs/heads/main` → Discord message + HTTP call to an approved test endpoint (in `HTTP_ALLOWED_HOSTS`). Write the steps in `docs/demo-mvp.md`.

**Why:** To prove the whole chain works end to end on a real developer use case, and to have a reliable demo (with a recording in case GitHub or Discord is down).

Depends on: [SVC-WEBHOOK], [SVC-HTTP], [SVC-DISCORD], [WEB5], [ENG2], [ENG3]

### Acceptance criteria

- [ ] Workflow: GitHub push webhook -> condition `{{ trigger.ref }}` equals `refs/heads/main` -> Discord message + HTTP request to an approved test endpoint
- [ ] Runs from the hook with no client open
- [ ] Reproducible steps written in docs, fallback recording kept

### Area

backend
```

### [TEST1] Backend test setup and core tests

Labels: `chore`, `backend` · Size: **M**

```markdown
### Goal

**What:** Add `vitest` + `supertest` to the backend, a Postgres service in the CI job, `npm test` in both root and backend. Tests: register/login, WF1/WF2 valid and invalid cases, condition branches, substitution.

**Why:** So we notice when a change breaks login, validation or the engine before it is merged. Running tests on every PR protects everyone's work.

Depends on: [WF1], [ENG2]

### Acceptance criteria

- [ ] Test runner configured in the backend workspace
- [ ] Tests for auth, workflow validation, branching and substitution
- [ ] CI runs lint, tests and build and fails visibly

### Area

backend
```

### [DOC1] First technical documentation of the core architecture

Labels: `docs` · Size: **S**

```markdown
### Goal

**What:** Write `docs/architecture.md`: component diagram (Mermaid), block contract, workflow JSON format, run statuses and failure rules, database tables, hook + dedup flow, how to run.

**Why:** So any teammate can understand how the engine, blocks and database fit together without reading all the code, and new members can contribute faster.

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

Labels: `docs` · Size: **S**

```markdown
### Goal

**What:** Update the GitHub Project and milestones, and write `docs/plan-review-m2.md`: what changed since M1, the evidence, the cost, and the final feature selection.

**Why:** To compare what we planned with what happened, adjust the rest of the project with real data, and lock our feature choice while there is still time.

### Acceptance criteria

- [ ] Updated task breakdown
- [ ] Written analysis of each meaningful change: evidence, cost, decision
- [ ] Feature selection confirmed or revised (last chance)

### Area

docs
```

### [HEALTH1] SYS-HEALTH: database check with bounded timeout

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** Turn `/health` into `{ status, checks: { database: { status, latencyMs } } }`: run `SELECT 1` raced against a 500 ms timeout, return 503 when a required check fails. Never include error messages or URLs.

**Why:** So when something breaks we see immediately which part (database first) instead of guessing from logs. The time limit keeps the check itself from hanging.

Depends on: [DB1]

### Acceptance criteria

- [ ] JSON response with one entry per dependency, database first
- [ ] Database down returns a failing HTTP status and names the database
- [ ] Each check bounded so the endpoint answers within 1 second
- [ ] No secret, connection string or stack trace in the response

### Area

backend
```

### [SEC1] SYS-SECRETS: complete .env.example and env-only secrets

Labels: `chore`, `docker` · Size: **S**

```markdown
### Goal

**What:** Complete `.env.example` with every variable (`JWT_SECRET`, `HOOK_INTERVAL_SECONDS`, `HTTP_ALLOWED_HOSTS`, provider ids...) with a comment and a fake value. Check Dockerfiles copy no `.env` and `.dockerignore` excludes it. Document `cp .env.example .env && docker compose up`.

**Why:** So anyone can start the project from a fresh clone in one command, and real secrets never end up in Git or in Docker images.

### Acceptance criteria

- [ ] `.env.example` lists every required variable with description and harmless placeholder
- [ ] Fresh clone + copied example file starts a running product (procedure in README)
- [ ] No secret in committed files or baked into images (Dockerfiles checked)

### Area

ci
```

### [SSRF1] SEC-SSRF: demonstrate the attack before protection

Labels: `docs`, `backend` · Size: **S**

```markdown
### Goal

**What:** On a local setup with `HTTP_ALLOWED_HOSTS=*` (never the deployed product), run a small internal-only container (e.g. `traefik/whoami`) in compose, create a workflow whose HTTP reaction calls it (and `http://db:5432`, `http://169.254.169.254`), record what leaks, and start `docs/security/ssrf.md` from the provided template.

**Why:** To see for ourselves what an attacker could reach through the HTTP reaction (database, internal services). Knowing the real impact tells us what the protection must block.

Depends on: [SVC-HTTP]

### Acceptance criteria

- [ ] Attack against an internal target we control reproduced and recorded, on a local setup with the host allow list turned off (`HTTP_ALLOWED_HOSTS=*`), never on the deployed product
- [ ] Potential impact stated
- [ ] Evidence note started from the provided security template

### Area

docs
```

## M3 - Final (66 issues: 26 S, 32 M, 8 L)

### [WF2] Key path reference validation on save

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Parse every `{{ node.key }}` in string params with a small regex parser and check that `node` comes earlier on the path and declares `key` in its `publishes` schema. Errors name the param and the bad path.

**Why:** So a typo like `{{ trigger.subjet }}` is caught at save time. Without it, the workflow would save fine and send empty messages later, which is hard to debug.

Depends on: [WF1]

### Acceptance criteria

- [ ] Parser for `{{ node.key }}` references in node params
- [ ] Reference to an undeclared key or to a later node rejected on save, with the offending path
- [ ] Unit tests

### Area

backend
```

### [HOOK1] Background hook scheduler

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Use `pg-boss` (a job queue stored in Postgres) to schedule a `poll-triggers` job every N seconds that calls each enabled workflow's trigger block. Interval from `HOOK_INTERVAL_SECONDS`.

**Why:** So automations run on their own, even when nobody has the app open. Using a queue stored in Postgres means no extra service to run and scheduled work survives a restart.

Depends on: [ENG1]

### Acceptance criteria

- [ ] Scheduler runs inside the server (or a worker) and polls enabled workflows
- [ ] Polling interval configurable
- [ ] Scheduler resumes after a server restart

### Area

backend
```

### [BLK1] Block template: trigger (polling and webhook)

Labels: `feature`, `backend` · Size: **L**

```markdown
### Goal

**What:** Two base classes in `backend/src/blocks/base/`: `PollingTrigger` (subclass writes `fetch(since)`, returns items with an `id`; base stores the cursor and calls HOOK2) and `WebhookTrigger` (subclass writes `verify(req)` and `parse(req)`).

**Why:** So adding a new trigger means writing only how to fetch its data. Scheduling, cursors and duplicate checks are written once, so no new service can forget them and each one is about 20 lines.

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

### [WEB6] Web builder: key path picker

Labels: `feature`, `frontend` · Size: **M**

```markdown
### Goal

**What:** In each param field, a "Insert data" menu listing `{{ node.key }}` from earlier nodes' `publishes` in about.json.

**Why:** So users pick data from earlier steps from a list instead of typing paths by hand, which avoids typos and shows what data is available.

Depends on: [WEB4]

### Acceptance criteria

- [ ] Picker lists only keys declared by earlier nodes
- [ ] Inserts `{{ node.key }}` into the focused field

### Area

frontend
```

### [ADR1] ENG-ADR: template and workflow engine record

Labels: `docs` · Size: **S**

```markdown
### Goal

**What:** Create `docs/adr/` with a MADR-style template and `0001-workflow-engine.md` (in-process engine vs job queue vs external engine) and `0002-hook-deduplication.md`. Each with date, status, alternatives, consequences.

**Why:** So the reasons behind big choices are written when they are fresh. Later, anyone can see why we chose this engine design and what we gave up.

### Acceptance criteria

- [ ] ADR template: context, alternatives, decision, consequences, date, status, why it deserved a record
- [ ] ADR on the workflow engine
- [ ] ADR on hook deduplication
- [ ] Rejected options rejected for this project, not declared universally bad

### Area

docs
```

### [AUTH3] Account confirmation

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Send a confirmation link with `nodemailer` (SMTP from env, Mailpit container in compose for dev). Token stored hashed with an expiry; `POST /auth/confirm` sets `confirmed_at`. Login refuses unconfirmed users. Web confirmation page.

**Why:** So we know the email belongs to the user (needed for password recovery and notifications) and bots can't create accounts with fake addresses.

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

Labels: `feature`, `backend` · Size: **L**

```markdown
### Goal

**What:** Google login with `openid-client` (authorization code + PKCE, state and nonce checked). New `identities` table (provider, subject, user_id) links the Google account to a local user. Login button and callback page on the web.

**Why:** So users can log in with an account they already have instead of yet another password. Linking it to a local user keeps one profile even if they used both methods.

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

Labels: `feature`, `backend` · Size: **L**

```markdown
### Goal

**What:** Generic `/services/:service/connect` and `/callback` routes using `openid-client` OAuth2 helpers with PKCE and state. Tokens stored in a `subscriptions` table per user and service.

**Why:** So users can let AREA act on GitHub, Gmail and others without giving us their password. One generic flow means each new OAuth service is configuration, not new code.

Depends on: [SVC1], [AUTH2]

### Acceptance criteria

- [ ] Generic connect / callback endpoints reusable by every OAuth2 service
- [ ] state validated on callback
- [ ] Delegated tokens stored per user and service, never returned to clients

### Area

backend
```

### [OAUTH2] Token refresh, disconnect and lifecycle doc

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `getAccessToken(userId, service)` refreshes the token when it expires soon and saves the new one. `DELETE /services/:service` revokes (when the provider supports it) and deletes the row. Document the token lifecycle.

**Why:** So automations keep working weeks later without the user logging in again, and disconnecting a service really removes our access.

Depends on: [OAUTH1]

### Acceptance criteria

- [ ] Expired access tokens refreshed before use
- [ ] Disconnect deletes stored tokens (and revokes them when the provider allows)
- [ ] Token lifecycle documented

### Area

backend
```

### [WEB8] Web: services page

Labels: `feature`, `frontend` · Size: **S**

```markdown
### Goal

**What:** Services page listing about.json services with connect / disconnect buttons and a connected badge (from `GET /services`).

**Why:** So users can see which services exist and connect the ones they use before building automations with them.

Depends on: [OAUTH1], [WEB1]

### Acceptance criteria

- [ ] Catalogue read from about.json, nothing hard-coded
- [ ] Connect / disconnect OAuth2 services, connected state visible

### Area

frontend
```

### [BLK3] Block template: OAuth2 service

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `OAuthService` base: a service declares `authUrl`, `tokenUrl`, `scopes`, and its blocks get `ctx.client` already authorised (via OAUTH2). Connect, callback and refresh come from OAUTH1.

**Why:** So adding an OAuth service (GitHub, Gmail...) is mostly filling in URLs and scopes. Token handling is written and secured once instead of per service.

Depends on: [OAUTH2], [BLK1], [BLK2]

### Acceptance criteria

- [ ] Service base declares auth URL, token URL and scopes; connect / callback / refresh come for free
- [ ] Blocks of that service receive an authenticated client that refreshes tokens itself
- [ ] Used by every OAuth2 service below

### Area

backend
```

### [BLK4] Block scaffold command and shared block contract tests

Labels: `chore`, `backend` · Size: **M**

```markdown
### Goal

**What:** `npm run new:block -- <service> <name> <kind>` script that copies a template file and registers it. A shared vitest suite runs on every registered block: schemas valid, `publishes` declared, bad params rejected, output matches `publishes`.

**Why:** So adding a block takes minutes and can't be done wrong: the command creates the skeleton, and the shared tests catch a block that doesn't follow the rules.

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

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `timer.every` and `timer.at` triggers built on `PollingTrigger`, using `cron-parser` for the schedule. Event key is the scheduled time.

**Why:** So users can schedule things: a daily report, a weekly reminder. It also gives us a trigger with no external API, useful for tests and demos.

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

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `github.newIssue` and `github.newPullRequest` polling triggers with `@octokit/rest` (`since` + `sort=created`), on a repo chosen as a param.

**Why:** So developers can react to their repositories: a new issue or PR can start an automation. GitHub is where our users spend their day.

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

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `github.createIssue` and `github.comment` reactions with `@octokit/rest`.

**Why:** So automations can act on repositories: open an issue from an alert, comment on a PR.

Depends on: [SVC-GH1]

### Acceptance criteria

- [ ] REAction: create an issue
- [ ] REAction: comment on an issue or PR
- [ ] Published keys declared

### Area

backend
```

### [SVC-DISCORD2] Service: Discord over OAuth2 and new-message Action

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Move Discord to `OAuthService`: the OAuth2 flow with `webhook.incoming` + `bot` scopes creates the channel webhook and adds our bot. Add a `discord.newMessage` polling trigger (REST `GET /channels/{id}/messages?after=`).

**Why:** So users connect Discord in one click instead of copying a webhook URL, and Discord can also start an automation (a message in a channel becomes a GitHub issue).

Depends on: [SVC-DISCORD], [BLK3]

### Acceptance criteria

- [ ] Discord connected through OAuth2 (`webhook.incoming` + `bot` scopes) instead of a pasted webhook URL
- [ ] Send-message REAction uses the webhook created by the OAuth flow
- [ ] Action: new message in a channel
- [ ] Published keys declared

### Area

backend
```

### [SVC-GOOGLE] Service: Gmail (new mail, send mail)

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Gmail service with `googleapis`: `gmail.newMail` trigger (`users.messages.list` with a `q` filter) and `gmail.send` reaction. Same Google OAuth client as OIDC login, extra scopes.

**Why:** So users can automate their mail: react to an important mail, send a summary by mail.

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

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Pick one more OAuth2 service the team really uses (Notion, GitLab, Spotify...), write its use case, then build one trigger and one reaction on `OAuthService`.

**Why:** To cover one more tool the team really uses, so the product solves a real need for us and we test it daily.

Depends on: [BLK3]

### Acceptance criteria

- [ ] Service chosen with a concrete use case written down
- [ ] At least one Action and one REAction
- [ ] Counts S, A, R re-checked against the formula

### Area

backend
```

### [PROJ1] Projects: group workflows by project (API)

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `projects` table and `/projects` CRUD; add `project_id` to workflows (migration with a default project for existing ones).

**Why:** So developers working on several apps can keep each app's automations separate instead of one long mixed list.

Depends on: [WF3]

### Acceptance criteria

- [ ] Project table and CRUD API scoped to the owner
- [ ] Each workflow belongs to a project
- [ ] Documented in OpenAPI

### Area

backend
```

### [PROJ2] Projects: web UI

Labels: `feature`, `frontend` · Size: **S**

```markdown
### Goal

**What:** Project switcher in the web header and filtered workflow list; create, rename, delete projects.

**Why:** So users can switch between projects and only see the automations that matter right now.

Depends on: [PROJ1], [WEB3]

### Acceptance criteria

- [ ] Project list, create, rename, delete
- [ ] Workflow list filtered by the selected project

### Area

frontend
```

### [TPL1] Ready-made automations catalogue (API)

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `backend/src/templates/*.json` ready-made workflow definitions with title, description, required services; `GET /templates` and `POST /templates/:id/use` that copies one into a project after checking subscriptions.

**Why:** So users can start from a working automation in one click instead of building from scratch, which is much faster for common needs.

Depends on: [PROJ1], [OAUTH1]

### Acceptance criteria

- [ ] Server-side list of ready-made workflows with title, description and required services
- [ ] Endpoint creates a workflow from one, in the chosen project
- [ ] Missing service subscription reported by name

### Area

backend
```

### [TPL2] Ready-made automations gallery (web)

Labels: `feature`, `frontend` · Size: **S**

```markdown
### Goal

**What:** Gallery page listing templates with search and required-service badges; "Use this" opens the builder with the copied workflow.

**Why:** So users discover what AREA can do and pick a ready-made automation without knowing how to build one.

Depends on: [TPL1], [WEB4]

### Acceptance criteria

- [ ] Gallery page with search
- [ ] "Use this" opens the builder pre-filled

### Area

frontend
```

### [ENG4] Run history API

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `GET /workflows/:id/runs` (paginated) and `GET /runs/:id` with node results.

**Why:** So both clients can show what each automation did and when, which is the first thing users check when something looks wrong.

Depends on: [ENG1]

### Acceptance criteria

- [ ] List runs per workflow with status and timing
- [ ] Run detail with per-node results
- [ ] Documented in OpenAPI

### Area

backend
```

### [WEB9] Web: run history page

Labels: `feature`, `frontend` · Size: **M**

```markdown
### Goal

**What:** Runs table per workflow and a run detail view showing each node's input, output and error.

**Why:** So users can see why a run failed (which step, which error, which data) and fix it themselves.

Depends on: [ENG4], [WEB3]

### Acceptance criteria

- [ ] Runs list per workflow
- [ ] Run detail with node outputs and errors

### Area

frontend
```

### [DEMO4] Meaningful workflow with at least four reaction nodes

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** Build a real workflow with 4+ reactions (e.g. new GitHub issue labelled bug → condition → create a Gmail mail, Discord message, GitHub comment, HTTP call to a status page) and record it.

**Why:** To show a long, realistic automation that saves real time, which proves the engine handles more than a toy chain.

Depends on: [SVC-GH2], [SVC-GOOGLE]

### Acceptance criteria

- [ ] Workflow with 4+ reaction nodes saves time on a real use case
- [ ] Runs end to end from a hook
- [ ] Scripted demo steps and fallback recording

### Area

backend
```

### [MOB1] Mobile: Android scaffold, server address and APK build

Labels: `feature`, `frontend` · Size: **L**

```markdown
### Goal

**What:** Create the Android app (proposed: React Native with Expo, to reuse React/TS skills; confirm in an ADR). Settings screen for the server URL. Docker Compose service `client_mobile` builds the APK (`expo prebuild` + Gradle) into a shared volume served by the web client at `/client.apk`.

**Why:** So users can follow their automations from their phone. Making the server address configurable lets the app work with any deployment, including a laptop on the local network.

Depends on: [AUTH2]

### Acceptance criteria

- [ ] App builds and installs on Android
- [ ] Server address configurable in the app
- [ ] Docker Compose produces the installable APK, command documented

### Area

frontend
```

### [MOB2] Mobile: register and login

Labels: `feature`, `frontend` · Size: **S**

```markdown
### Goal

**What:** Login and register screens calling the same API; token in `expo-secure-store`.

**Why:** So users can log in on their phone with the same account.

Depends on: [MOB1]

### Acceptance criteria

- [ ] Register and login screens
- [ ] Token stored securely, logout

### Area

frontend
```

### [MOB3] Mobile: workflows, toggle and run history

Labels: `feature`, `frontend` · Size: **M**

```markdown
### Goal

**What:** Workflows screen grouped by project, enabled toggle, and run list + run detail (reuse ENG4).

**Why:** So users can pause an automation or check what it did while away from their computer.

Depends on: [MOB2], [PROJ1], [ENG4]

### Acceptance criteria

- [ ] List workflows grouped by project
- [ ] Enable / disable toggle
- [ ] Run history: runs list and run detail

### Area

frontend
```

### [MOB5] Mobile: services page

Labels: `feature`, `frontend` · Size: **M**

```markdown
### Goal

**What:** Services screen from about.json with connect / disconnect (OAuth in the system browser via `expo-auth-session`).

**Why:** So users can connect a service from the phone too, and the mobile app isn't missing features compared to the web.

Depends on: [MOB2], [OAUTH1]

### Acceptance criteria

- [ ] Services from about.json
- [ ] Connect / disconnect OAuth2 services

### Area

frontend
```

### [MOB6] Mobile: i18n with two languages

Labels: `feature`, `frontend` · Size: **S**

```markdown
### Goal

**What:** `i18next` + `react-i18next` with English and French on every mobile screen, language picker in settings.

**Why:** So French and English speakers can both use the app comfortably.

Depends on: [MOB5]

### Acceptance criteria

- [ ] i18n library set up
- [ ] Every main-flow screen translated, language switch

### Area

frontend
```

### [WEB10] Web: i18n with two languages

Labels: `feature`, `frontend` · Size: **M**

```markdown
### Goal

**What:** `i18next` + `react-i18next` with `en` and `fr` JSON files, a language switcher, and the eslint rule `i18next/no-literal-string` on pages.

**Why:** So French and English speakers can both use the web app comfortably, and adding a language later is just a new file.

Depends on: [WEB6]

### Acceptance criteria

- [ ] i18n library set up with a language switcher
- [ ] Every main-flow screen translated, no hard-coded strings left

### Area

frontend
```

### [A11Y1] Web: WCAG AA audit and fixes

Labels: `feature`, `frontend` · Size: **L**

```markdown
### Goal

**What:** Run axe (`@axe-core/react` in dev + Lighthouse) and keyboard-only tests on each web screen, add `eslint-plugin-jsx-a11y`, fix contrast, labels, focus order, React Flow keyboard use.

**Why:** So people using a keyboard, a screen reader or with low vision can use the web app, including the builder.

Depends on: [WEB9], [WEB8]

### Acceptance criteria

- [ ] Audit with named tool(s) on listed screens
- [ ] Issues fixed, remaining ones explained

### Area

frontend
```

### [A11Y2] Mobile: WCAG AA audit and fixes

Labels: `feature`, `frontend` · Size: **M**

```markdown
### Goal

**What:** Audit the app with Android Accessibility Scanner and TalkBack, fix labels (`accessibilityLabel`), touch target sizes and contrast.

**Why:** So the mobile app is usable with TalkBack and larger text, not only for users with perfect sight and dexterity.

Depends on: [MOB6]

### Acceptance criteria

- [ ] Audit with named tool(s) on listed screens
- [ ] Issues fixed, remaining ones explained

### Area

frontend
```

### [A11Y3] Accessibility audit report

Labels: `docs` · Size: **S**

```markdown
### Goal

**What:** Write `docs/accessibility-audit.md`: tools, screens, findings, fixes, what is left and why.

**Why:** So we know exactly what was tested, what we fixed and what is left, and can plan the remaining fixes.

Depends on: [A11Y1], [A11Y2]

### Acceptance criteria

- [ ] What was measured, with which tool, on which screens
- [ ] What was fixed and what was left unfixed and why

### Area

docs
```

### [WEB11] Web: responsive layout and visual consistency

Labels: `feature`, `frontend` · Size: **M**

```markdown
### Goal

**What:** Shared layout and components (buttons, forms, cards), responsive breakpoints, a short UI review with someone outside the feature.

**Why:** So the app looks and behaves the same everywhere and works on small screens, which makes it easier to learn and nicer to use.

Depends on: [WEB9]

### Acceptance criteria

- [ ] Works on mobile and desktop widths
- [ ] Shared components and styles
- [ ] Navigation reviewed by someone outside the feature

### Area

frontend
```

### [AINODE1] AI-NODE: model provider interface and deterministic implementation

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** `ModelProvider` interface (`complete({ system, input, schema, maxTokens, signal })`) and an `EchoProvider` that returns a fixed transformation of its input with no network call.

**Why:** So the engine never depends on one AI provider. The deterministic version also lets us test AI workflows for free, offline and with the same result every time.

Depends on: [ENG1]

### Acceptance criteria

- [ ] Provider interface (input, output, limits)
- [ ] Deterministic implementation: same input gives same output, nothing leaves the machine
- [ ] Shared with AI-GUARD so it counts once

### Area

backend
```

### [AINODE2] AI-NODE: real provider implementation and config switch

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `AnthropicProvider` using `@anthropic-ai/sdk` with `client.messages.parse()` + a zod output schema (structured outputs). Model from `AI_MODEL` (default `claude-opus-5-5`), key from `ANTHROPIC_API_KEY`. `AI_PROVIDER=echo|anthropic` picks the provider.

**Why:** So users get real AI results, and we can switch provider or model by changing a setting. Structured outputs make sure the AI returns the fields later steps expect.

Depends on: [AINODE1]

### Acceptance criteria

- [ ] One real provider implemented
- [ ] Switching real / deterministic is configuration only
- [ ] API key read from the environment, never logged

### Area

backend
```

### [AINODE3] AI-NODE: AI node type with per-instance declared keys

Labels: `feature`, `backend` · Size: **L**

```markdown
### Goal

**What:** `ai.run` block on `Reaction` with two use cases, e.g. `summarize` (text → summary) and `classify` (text → label from a list). Output keys declared per node instance and used by WF2.

**Why:** So AI becomes a normal step in a workflow (summarize a mail, classify an issue) whose results later steps can use like any other data.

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

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Per-user daily quota in a `ai_usage` table, `AbortSignal.timeout`, input size limit checked with `client.messages.countTokens`. Each limit fails the node with a clear message visible in the run detail.

**Why:** So one user or one runaway workflow can't burn through our AI budget or hang a run.

Depends on: [AINODE3]

### Acceptance criteria

- [ ] Quota, timeout and input size limits documented and configurable
- [ ] Each limit demonstrated with what the user sees when reached

### Area

backend
```

### [AINODE5] AI-NODE: response cache and dry run

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Cache results in an `ai_cache` table keyed by sha256 of (provider, model, prompt, input). A `dryRun` flag returns the exact request body instead of sending it.

**Why:** So we don't pay twice for the same answer, and users can check exactly what would be sent to the AI before sending it.

Depends on: [AINODE3]

### Acceptance criteria

- [ ] Identical repeated work served without a second outbound call
- [ ] Dry run shows exactly what would be requested without sending it

### Area

backend
```

### [AINODE6] Web builder: AI node configuration

Labels: `feature`, `frontend` · Size: **M**

```markdown
### Goal

**What:** Builder panel for `ai.run`: use case picker, input with key paths, output key list, "Dry run" button showing the request.

**Why:** So users set up AI steps in the builder like any other step, without editing JSON.

Depends on: [AINODE5], [WEB6]

### Acceptance criteria

- [ ] Pick the use case, edit the prompt inputs with key paths
- [ ] Declare output keys so later nodes can reference them
- [ ] Dry run button shows the outgoing request

### Area

frontend
```

### [GUARD1] AI-GUARD: personal data redaction with fixed categories

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `redactor.js`: categories fixed in node config (`personName` from a configured employee list, `email`, `phone`, `iban`) detected by list + regex, replaced by `⟦PERSON_1⟧`-style placeholders before the provider call. Visible in the dry run.

**Why:** So private data like employee names or emails never leaves the company to the AI provider.

Depends on: [AINODE1], [AINODE5]

### Acceptance criteria

- [ ] Fixed, documented list of personal data categories in node configuration
- [ ] Identifiers replaced by placeholders before the outbound request
- [ ] Outbound request readable by the evaluator before it leaves; three planted identifiers absent

### Area

backend
```

### [GUARD2] AI-GUARD: restore identifiers byte for byte

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** Keep the placeholder → value map for the run and replace placeholders in the output, with a byte-for-byte test on the echo provider.

**Why:** So the user still gets a useful result with the real names back in it, even though the AI never saw them.

Depends on: [GUARD1]

### Acceptance criteria

- [ ] Placeholders mapped back to the original identifiers in the node output
- [ ] Byte-for-byte equality tested on the pass-through implementation

### Area

backend
```

### [GUARD3] AI-GUARD: third-party content boundary and blocked attempts log

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Put third-party text only inside a delimited data block of the user message, instructions only in `system`, structured output so keys can't change. Detect obvious injection patterns and record them in a `guard_events` table (date, workflow).

**Why:** So text written by outsiders (a mail, an issue) can't hijack the AI step and make it do something else. Logging blocked attempts tells us when someone tries.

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

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `backend/test/guard/payloads.json` with 20+ attacks and their intended effect, and `npm run guard:test` that runs them through the node on the echo provider and prints a pass/fail table.

**Why:** So we can check, in one command, that the protection still holds after every change, against a fixed list of real attack examples.

Depends on: [GUARD2], [GUARD3]

### Acceptance criteria

- [ ] Corpus of 20+ payloads, each stating the effect it attempts
- [ ] One command runs the corpus and reports per payload: keys unchanged, effect did not happen
- [ ] Runs with no model called

### Area

backend
```

### [REV1] AI-REVIEW: review node suspends the run

Labels: `feature`, `backend` · Size: **L**

```markdown
### Goal

**What:** `review.approve` block: the engine saves the run as `waiting_review` with its position and outputs, and stops. A `reviews` table holds the pending value. A pg-boss job resumes the run later.

**Why:** So a human can approve an AI-written answer before it is sent. Saving the paused run in the database means a server restart doesn't lose it.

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

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** `GET /reviews`, `POST /reviews/:id/approve` (optional edited value) and `/reject`. Approve resumes the run with the edited value as the node output; reject sets the run to `rejected`.

**Why:** So the reviewer can approve, fix or refuse the draft, and what they approve is exactly what gets sent.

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

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** When the review is created, schedule a pg-boss job with `startAfter` = configured delay that moves an unanswered review to the configured terminal state (`rejected` or `expired`).

**Why:** So a forgotten review doesn't block a workflow forever: after a set delay it ends in a clear, chosen state.

Depends on: [REV1]

### Acceptance criteria

- [ ] Delay and terminal state configurable per node
- [ ] Unanswered review reaches the terminal state after the delay (1 minute in demo), also across a restart

### Area

backend
```

### [REV4] AI-REVIEW: web pending reviews page

Labels: `feature`, `frontend` · Size: **S**

```markdown
### Goal

**What:** Web pending reviews page with the produced value in an editable field and approve / reject buttons.

**Why:** So reviewers have one page to see and handle everything waiting for them.

Depends on: [REV2], [WEB1]

### Acceptance criteria

- [ ] Pending reviews listed with the produced value
- [ ] Approve, edit then approve, reject

### Area

frontend
```

### [REV5] AI-REVIEW: mobile pending reviews list (read only)

Labels: `feature`, `frontend` · Size: **S**

```markdown
### Goal

**What:** Mobile screen listing pending reviews, read only.

**Why:** So reviewers get notified on their phone that something is waiting, even if they act on it from the web.

Depends on: [REV2], [MOB2]

### Acceptance criteria

- [ ] Pending reviews listed in the app
- [ ] No approve / reject action on mobile

### Area

frontend
```

### [SSRF2] SEC-SSRF: block private, loopback and reserved ranges

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** In the shared `undici` client, resolve the host with `dns.lookup(all)` and reject private, loopback, link-local and reserved ranges with `ipaddr.js`. Allow only `http`/`https`. This replaces the M2 `HTTP_ALLOWED_HOSTS` list.

**Why:** So a user can't use our HTTP reaction to reach our database, internal services or cloud metadata.

Depends on: [SSRF1]

### Acceptance criteria

- [ ] Private, loopback, link-local and reserved IPv4 / IPv6 ranges rejected
- [ ] Replaces the M2 host allow list, so users can call any public URL
- [ ] Scheme allow list documented and enforced
- [ ] Evaluator can try at least three blocked addresses

### Area

backend
```

### [SSRF3] SEC-SSRF: DNS rebinding protection

Labels: `feature`, `backend` · Size: **M**

```markdown
### Goal

**What:** Pass a custom `connect.lookup` to the `undici` Agent so the socket connects to the IP that was checked, not a new DNS answer.

**Why:** So an attacker can't pass the check with a domain that first points outside, then switches to an internal address.

Depends on: [SSRF2]

### Acceptance criteria

- [ ] Connection made to the IP that was checked
- [ ] Mechanism and its limits documented

### Area

backend
```

### [SSRF4] SEC-SSRF: redirects, timeout and size limit

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** Set `maxRedirections: 0` (or revalidate each hop), `headersTimeout`/`bodyTimeout`, and stop reading the body after a max size.

**Why:** So a redirect can't send a request somewhere we blocked, and a slow or huge response can't hang our server or fill its memory.

Depends on: [SSRF2]

### Acceptance criteria

- [ ] Redirects not followed, or revalidated with the same rules (choice documented)
- [ ] Stated timeout and max response size; slow or oversized target stopped

### Area

backend
```

### [SSRF5] SEC-SSRF: blocked call log and evidence note

Labels: `docs`, `backend` · Size: **S**

```markdown
### Goal

**What:** Log blocked calls with `pino` (url host, reason, workflow, time) and finish `docs/security/ssrf.md` with before/after evidence.

**Why:** So an operator can see who tried to reach internal targets, and we have written proof the protection works.

Depends on: [SSRF3], [SSRF4]

### Acceptance criteria

- [ ] Blocked call leaves an operator-readable record
- [ ] Evidence note: scenario, reproduction, observation, protection and location, result, limitations

### Area

docs
```

### [SEC2] SYS-SECRETS: secret scanning in CI over full history

Labels: `ci` · Size: **S**

```markdown
### Goal

**What:** Add `gitleaks/gitleaks-action` to CI on every PR and run `gitleaks detect` over the full history once; document any finding as revoked.

**Why:** So a password or token committed by mistake is caught immediately, and we know the history is clean.

### Acceptance criteria

- [ ] Secret scanner (e.g. gitleaks) runs on every PR
- [ ] Full-history scan clean, or every historical secret documented as revoked with proof

### Area

ci
```

### [SEC3] SYS-SECRETS: no secrets in logs

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** Use `pino` with `redact` paths (authorization header, tokens, passwords, DATABASE_URL), and a `scripts/check-logs.sh` that greps `docker compose logs` for the values from `.env`.

**Why:** So logs can be shared for debugging without leaking tokens or passwords.

Depends on: [SEC1]

### Acceptance criteria

- [ ] Logger redacts tokens, passwords and connection strings
- [ ] Script greps the logs of a full AREA run for known secret values and finds none

### Area

backend
```

### [HEALTH2] SYS-HEALTH: hook scheduler and auth provider checks

Labels: `feature`, `backend` · Size: **S**

```markdown
### Goal

**What:** Add checks: pg-boss scheduler (last heartbeat age) and Google OIDC discovery document (cached, 500 ms timeout). Use `/health` in compose `healthcheck` for the server.

**Why:** So we also see when the scheduler stops or Google login is down, the two failures that silently stop automations.

Depends on: [HEALTH1], [HOOK1], [AUTH4]

### Acceptance criteria

- [ ] Hook scheduler liveness reported
- [ ] Third-party authentication providers reported
- [ ] A failing hook scheduler or auth provider turns the answer into a failing status and is named in it
- [ ] Docker Compose healthchecks use the endpoint

### Area

backend
```

### [ADR2] ENG-ADR: final records and defense rehearsal

Labels: `docs` · Size: **S**

```markdown
### Goal

**What:** Add ADRs for token storage, AI provider abstraction and the Android stack; mark superseded ones; rehearse "what if we had chosen X" as a team.

**Why:** So records stay true as decisions change, and every member can explain what we gave up and why.

Depends on: [ADR1]

### Acceptance criteria

- [ ] At least one more ADR (persistence, token storage or AI provider abstraction)
- [ ] Superseded records updated with status and link to replacement
- [ ] Each member rehearsed: what the product looks like under a rejected option

### Area

docs
```

### [TEST2] OpenAPI contract tests

Labels: `chore`, `backend` · Size: **S**

```markdown
### Goal

**What:** Turn on `validateResponses` in `express-openapi-validator` during tests, so any response not matching `openapi.yaml` fails the suite.

**Why:** So the API never drifts from its documentation, which is what the web and mobile developers code against.

Depends on: [TEST1]

### Acceptance criteria

- [ ] Responses validated against the spec, error responses included
- [ ] Every endpoint the clients call covered, runs in CI

### Area

backend
```

### [TEST3] Functional tests for the main flow

Labels: `chore`, `backend` · Size: **M**

```markdown
### Goal

**What:** Supertest scenario: register, login, create a webhook workflow, POST the webhook, check the run; plus expired token, unreachable URL and invalid workflow cases.

**Why:** So the full user path (sign up to automation run) and its common failures are checked automatically on every change.

Depends on: [TEST1], [ENG4]

### Acceptance criteria

- [ ] Register, login, create workflow, trigger, check run
- [ ] Failure paths: expired token, unreachable service, invalid workflow

### Area

backend
```

### [TEST4] Web client tests

Labels: `chore`, `frontend` · Size: **M**

```markdown
### Goal

**What:** `vitest` + `@testing-library/react` in the frontend: login form errors, builder blocks a second condition, key path picker.

**Why:** So the trickiest UI logic (forms, builder rules) doesn't break unnoticed.

Depends on: [WEB6]

### Acceptance criteria

- [ ] Test runner set up in the frontend workspace
- [ ] Tests for login and builder validation, run in CI

### Area

frontend
```

### [CD1] Automatic deployment without manual steps

Labels: `ci` · Size: **L**

```markdown
### Goal

**What:** GitHub Actions job on `main`: build images, push to GHCR, SSH to the target host and `docker compose pull && up -d`; upload the APK as an artifact.

**Why:** So every merge is deployed automatically, the same way every time, with no one doing manual steps that can be forgotten.

Depends on: [MOB1]

### Acceptance criteria

- [ ] Deployment triggered automatically
- [ ] APK artifact produced by the pipeline
- [ ] No manual step needed

### Area

ci
```

### [DOC2] HOWTOCONTRIBUTE.md

Labels: `docs` · Size: **S**

```markdown
### Goal

**What:** `HOWTOCONTRIBUTE.md`: add a service, a trigger, a reaction with `npm run new:block`, run contract tests, check about.json.

**Why:** So a new contributor can add a service or block on their own by following a short, tested procedure.

Depends on: [BLK4]

### Acceptance criteria

- [ ] Step by step procedure someone else can follow
- [ ] Covers each block template, the scaffold command, contract tests and about.json

### Area

docs
```

### [DOC3] Final README and technical documentation

Labels: `docs` · Size: **M**

```markdown
### Goal

**What:** Final README (setup, commands, endpoints, APK link, API docs link) and `docs/` updates; a table mapping each acceptance criterion of our 7 features to where it is observed.

**Why:** So anyone can install, run and understand the project from the docs alone, and see where each feature can be checked.

Depends on: [DOC1]

### Acceptance criteria

- [ ] README: setup, operation, public API, commands and resulting endpoints/artifacts
- [ ] Workflow model, failure semantics and persistence model up to date
- [ ] Each selected feature: where each acceptance criterion can be observed

### Area

docs
```

### [DOC4] Final plan and post-mortem

Labels: `docs` · Size: **S**

```markdown
### Goal

**What:** Final GitHub Project state and `docs/post-mortem.md`.

**Why:** To learn from the project: what worked, what didn't, and what we would do differently next time.

### Acceptance criteria

- [ ] Final planning artifacts reflect what happened
- [ ] Post-mortem: successes, failures, changes, evidence, failed experiments, what we would do differently

### Area

docs
```

### [DOC5] Presentation, demo script and fallback recordings

Labels: `docs` · Size: **M**

```markdown
### Goal

**What:** Slides, demo script with timings, fallback recordings, one slide per member's decision.

**Why:** To present the product clearly, with a safe demo plan and each member ready to explain their decisions.

Depends on: [DEMO4]

### Acceptance criteria

- [ ] Slides and live demo script
- [ ] Fallback recordings for demos relying on third parties
- [ ] Each member's architecture decision to defend

### Area

docs
```
