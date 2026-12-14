# Workflow engine design

- **Status:** Proposed
- **Date:** 2026-12-14
- **Issue:** #38 (ENG-ADR)

## Why this deserved a record

The engine is the core of the product: every other feature (triggers, nodes, run history, notifications) depends on how and where a workflow runs. Moving from one design to another later (for example to a job queue) touches deployment, error handling and data model, so it is expensive to undo. A reader joining later will naturally ask "why not use a queue or an existing engine?"

## Context

A workflow is a trigger followed by a chain of nodes. Each node publishes values that later nodes read with `{{ node.key }}` (#19). Workflow definitions, inputs and outputs are stored as JSON in PostgreSQL (JSONB). References are validated when the workflow is saved (#15), and each run is recorded in the run history with a status (for example `failed`).

The scheduler (#20) polls every enabled trigger each `HOOK_INTERVAL_SECONDS`. For each new event (see [0002](0002-hook-deduplication.md)) it must run the matching workflow.

Constraints:

- Backend in Node.js 22, Express 5, plain JavaScript ESM, with PostgreSQL 16.
- Everything must start with `docker compose up`; we want as few services as possible.
- Team of 4, MVP due on December 14, so the design must be quick to build and understand.
- Expected load is low: a few users, polling every few seconds or minutes, short runs (API calls and messages).

## Options considered

Options are rejected for this project at this stage, not declared bad in general.

| Option                                                 | What it is                                                                                                                          | Main issue for us                                                                                                                                                                                        |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **In-process engine**                                  | The engine is a module of the backend. The scheduler calls it directly and it runs the nodes in order, in the same Node.js process. | No built-in retries or durability; runs share the process with the API.                                                                                                                                  |
| Job queue (BullMQ + Redis, or pg-boss)                 | The scheduler enqueues a job; separate workers run it. Gives retries, delays and scaling of workers.                                | Adds a service (Redis) or a new dependency and a worker process to deploy. Its benefits matter at a load and run length we do not have yet.                                                              |
| External workflow engine (Temporal, n8n, Airflow, ...) | A separate system executes and stores the workflows.                                                                                | Heavy to deploy and learn for a team of 4. It brings its own workflow model, while our own model (nodes, `{{ node.key }}`, our run history) is the product itself, so we would need a translation layer. |

## Decision

Use an **in-process engine**: a module of the backend with one entry point, roughly `runWorkflow(workflow, event)`, called by the scheduler.

- Nodes run one after the other. The output of each node is kept in memory for the later nodes (`{{ node.key }}`).
- The first node that fails stops the run, which is recorded as `failed` with an error that names the cause (for example a missing value, see the "Missing values" decision).
- Every run and its result are written to the run history in PostgreSQL.
- The engine does not know where it is called from. It takes plain data in and returns a result, so it can later be called by a queue worker without being rewritten.
- Nodes must use asynchronous I/O and timeouts, so that one slow run does not block the API.

## Consequences

- **Good:** nothing new to deploy; one codebase and one process to debug; simple to test (call the function with a workflow and an event); fastest option to deliver for the MVP.
- **Good:** with deduplication in PostgreSQL ([0002](0002-hook-deduplication.md)), two server instances can already run side by side without running the same event twice.
- **Bad:** a run is not durable. If the process stops during a run, that run is lost and not retried. This is consistent with the at-most-once choice in 0002.
- **Bad:** no automatic retries, delayed steps or rate limiting between runs. A failed run stays `failed` until the next event.
- **Bad:** runs and API requests share one process, so a CPU-heavy node could slow the API. Current nodes are I/O only.
- **Revisit if:** we need retries, scheduled delays or very long runs; the load requires separate workers; or runs must survive a restart. The most likely next step is a queue on top of PostgreSQL (pg-boss), reusing the same engine function inside workers.
