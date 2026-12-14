# AREA

**AREA** is an automation platform for developers, in the spirit of IFTTT and Zapier.
You connect services together with **workflows**: when something happens in one service (an **Action**), AREA automatically does something in another (a **REAction**).

> _When a GitHub issue labelled `bug` is opened → post a message on Discord and call our status page._

Workflows run on their own on the server, even when nobody has the app open.

---

## Table of contents

- [Concepts](#concepts)
- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Development](#development)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Contributing](#contributing)

---

## Concepts

| Term                 | Meaning                                                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Service**          | A third-party platform AREA can talk to (GitHub, Discord, an HTTP API...). Each service offers blocks.                                 |
| **Action** (trigger) | An event AREA detects in a service: _a new issue_, _a webhook was received_... It is always the first step of a workflow.              |
| **REAction**         | A task AREA performs in response: _send a message_, _call a URL_...                                                                    |
| **Condition**        | An optional `if` step that splits the workflow into a _true_ and a _false_ branch.                                                     |
| **Workflow**         | One Action, followed by one or more REActions, with at most one condition. Stored as JSON, so new block types need no database change. |
| **Run**              | One execution of a workflow. Every run and every step's result is saved, so you can see what happened and why something failed.        |

Later steps will be able to reuse data from earlier ones with key paths such as `{{ n1.title }}` (in progress).

## Features

**Available**

- Account creation and login (username / email + password, hashed with argon2)
- Token-based authentication (JWT), the same for web and mobile clients
- Workflow API: create, edit, delete, enable / disable, scoped to the owner
- Workflow validation on save, with clear errors pointing to the faulty step
- Workflow engine that runs each step in order and records every run and step result
- Background scheduler that checks enabled workflows automatically, and survives restarts
- Event deduplication: the same event never triggers a workflow twice
- Service catalogue at `/about.json`, generated from the registered blocks
- Interactive API documentation (OpenAPI + Swagger UI)
- Health endpoint reporting the state of the database

**In progress / planned**

- More services (webhooks, HTTP requests, Discord, GitHub...)
- Conditions and branches, key path substitution
- Visual workflow builder in the web client
- Account confirmation by email, login with an external provider (OIDC), OAuth access to services
- Android client

## Architecture

```mermaid
flowchart LR
  Web[Web client<br/>React + Vite] -->|REST + JWT| API
  Mobile[Mobile client<br/>planned] -->|REST + JWT| API
  subgraph Server[Application server - Node.js / Express]
    API[REST API<br/>validated by openapi.yaml]
    Engine[Workflow engine]
    Scheduler[Hook scheduler<br/>pg-boss]
    Registry[Block registry<br/>services, actions, reactions]
  end
  API --> Engine
  Scheduler -->|poll triggers| Registry
  Scheduler -->|new events| Engine
  Engine --> Registry
  Registry -->|calls| Ext[Third-party services]
  Server --> DB[(PostgreSQL)]
```

1. The **web client** (and later the mobile client) talks only to the REST API.
2. The **API** checks every request against `backend/openapi.yaml` and returns errors in one format: `{ "error": { "code", "message", "details" } }`.
3. The **scheduler** asks the trigger of every enabled workflow for new events at a fixed interval.
4. Each new event is recorded once (deduplication), then the **engine** runs the workflow's steps in order and stores the run.
5. **Blocks** (triggers, conditions, reactions) live in a registry. Adding a service means adding blocks, not changing the engine.

## Tech stack

| Part                       | Technology                                         |
| -------------------------- | -------------------------------------------------- |
| Server                     | Node.js 22, Express 5 (JavaScript, ESM)            |
| Database                   | PostgreSQL 16, Knex (migrations and queries)       |
| Background jobs            | pg-boss (queue stored in PostgreSQL)               |
| Auth                       | argon2 (password hashing), jose (JWT)              |
| API contract               | OpenAPI 3.1, express-openapi-validator, Swagger UI |
| Validation of block params | zod                                                |
| Web client                 | React, Vite                                        |
| Packaging                  | Docker, Docker Compose                             |
| Quality                    | ESLint, Prettier, GitHub Actions                   |

The reasons behind the main choices are recorded in [`docs/adr/`](docs/adr/).

## Quick start

Requirements: **Docker** with **Docker Compose v2**.

```bash
git clone git@github.com:TheGoldFlash/Area.git
cd Area
cp .env.example .env
docker compose up --build
```

| What                           | URL                                |
| ------------------------------ | ---------------------------------- |
| Web client                     | http://localhost:8081              |
| API                            | http://localhost:8080              |
| API documentation (Swagger UI) | http://localhost:8080/docs         |
| OpenAPI description            | http://localhost:8080/openapi.json |
| Service catalogue              | http://localhost:8080/about.json   |
| Health check                   | http://localhost:8080/health       |

Database migrations run automatically when the server starts.

To stop: `docker compose down`. To also **delete the database**: `docker compose down -v`.

## Configuration

All configuration comes from environment variables, read from `.env`.
[`.env.example`](.env.example) lists every variable with a description and a harmless placeholder.

| Variable                                            | Purpose                                      | Default                       |
| --------------------------------------------------- | -------------------------------------------- | ----------------------------- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Database credentials                         | `area` / `change-me` / `area` |
| `DATABASE_URL`                                      | Only when running the backend outside Docker | built by Compose              |
| `PORT`                                              | Backend port                                 | `8080`                        |
| `JWT_SECRET`                                        | Signs login tokens, at least 32 characters   | placeholder                   |
| `JWT_EXPIRES_IN`                                    | Token lifetime                               | `1h`                          |
| `HOOK_INTERVAL_SECONDS`                             | How often triggers are checked (`0` = off)   | `30`                          |
| `HTTP_ALLOWED_HOSTS`                                | Hosts the HTTP reaction may call             | empty                         |

> The placeholders work for local development. Before any shared or public deployment, replace at least `POSTGRES_PASSWORD` and `JWT_SECRET` (`openssl rand -base64 48`).
> Secrets live only in `.env`, which is ignored by Git and never copied into Docker images.

## Development

Install dependencies (npm workspaces, from the repository root):

```bash
npm install
```

Useful commands:

| Command                                  | What it does                      |
| ---------------------------------------- | --------------------------------- |
| `npm run lint`                           | ESLint on all workspaces          |
| `npm run format:check`                   | Prettier check                    |
| `npm run migrate -w backend`             | Apply database migrations         |
| `npm run migrate:rollback -w backend`    | Undo the last batch of migrations |
| `npm run migrate:make -w backend <name>` | Create a new migration file       |

Inside Docker, prefix backend commands with `docker compose exec server`, for example:

```bash
docker compose exec server npm run migrate:rollback -w backend
```

### Adding a service

A service is a set of blocks in `backend/src/blocks/<service>/`. Each block is declared with `defineBlock` (id, kind, params schema, published keys, `execute`) and the service with `defineService`. See the `echo` test service for a minimal example. Registered blocks appear automatically in `/about.json`.

Trigger blocks return a list of events `{ key, data }`. `key` is the provider's own id, used to never run the same event twice.

## Project structure

```
.
├── backend/                 Application server
│   ├── migrations/          Knex migrations (database schema)
│   ├── openapi.yaml         API contract
│   ├── knexfile.js
│   └── src/
│       ├── auth/            JWT and requireAuth middleware
│       ├── blocks/          Block registry and services
│       ├── engine/          Workflow engine (runs and step results)
│       ├── hooks/           Scheduler and event deduplication
│       ├── routes/          REST routes (auth, workflows...)
│       ├── workflows/       Workflow validation
│       ├── errors.js        Shared error format
│       ├── health.js        Health checks
│       └── index.js         Server entry point
├── frontend/                Web client (React + Vite)
├── docs/                    Documentation and decision records
├── docker-compose.yml
└── .env.example
```

## Documentation

| Document                               | Content                                                    |
| -------------------------------------- | ---------------------------------------------------------- |
| [`docs/database.md`](docs/database.md) | Tables, workflow JSON format, relations                    |
| [`docs/auth.md`](docs/auth.md)         | Token strategy, protected routes, error codes              |
| [`docs/demo-mvp.md`](docs/demo-mvp.md) | MVP demo: GitHub push → condition → Discord + HTTP call    |
| [`docs/adr/`](docs/adr/)               | Architecture decision records (why we chose what we chose) |
| http://localhost:8080/docs             | Live API reference                                         |

## Contributing

1. Pick an issue and create a branch named `feat/<issue-number>-<short-name>` (CI enforces this pattern), for example `feat/21-hook-dedup`.
2. Commit messages are checked by a Git hook (`.githooks/commit-msg`). If your clone doesn't run it yet, enable it with `git config core.hooksPath .githooks`.
3. Before pushing, run `npm run lint` and `npm run format:check`, and check that `docker compose up --build` still works.
4. Open a pull request with `Closes #<issue>` and fill in the template, **including "Author notes"**: decisions, rejected alternatives and problems met. They are archived automatically when the PR is merged.
5. `main` is protected: every change goes through a reviewed pull request.
