# 0002: Hook event deduplication

- **Status:** Proposed
- **Date:** 2026-12-12
- **Issue:** #21 (HOOK2)

## Context

The scheduler (#20) polls each enabled workflow's trigger every `HOOK_INTERVAL_SECONDS`. Most providers answer "what happened recently?", so the same event (a GitHub issue, a Discord message, a webhook delivery) is returned by several polls in a row. Without deduplication, a user would get the same notification on every poll.

Deduplication must also hold:

- **after a server restart** (memory is lost);
- **if two pollers run at the same time** (two server instances, or a slow poll overlapping the next one).

## Options considered

| Option                                            | Survives restart | Safe with 2 pollers | Notes                                                    |
| ------------------------------------------------- | ---------------- | ------------------- | -------------------------------------------------------- |
| In-memory `Set` of seen ids                       | No               | No                  | Simplest, but loses everything on restart                |
| "Last seen" cursor per workflow (timestamp or id) | Yes              | No, needs locking   | Depends on the provider returning ordered, monotonic ids |
| **Unique row per (workflow, event) in Postgres**  | **Yes**          | **Yes**             | The database refuses duplicates atomically               |

## Decision

Each trigger event carries a stable `key`: the provider's own id (issue id, message id, webhook delivery id). Before running a workflow, the scheduler inserts `(workflow_id, event_key)` into `hook_events`:

```sql
INSERT INTO hook_events (workflow_id, event_key) VALUES (?, ?)
ON CONFLICT (workflow_id, event_key) DO NOTHING
RETURNING id
```

- A row comes back: the event is new, so run the workflow.
- No row: the event was already seen, so skip it.

`hook_events` has `UNIQUE (workflow_id, event_key)` (migration from DB2, #8).

## Consequences

- **Restart-safe and concurrency-safe:** the unique constraint is checked atomically by Postgres, so two pollers can never both claim the same event.
- **Per workflow:** the same provider event can run two different workflows, each once.
- **At-most-once:** the event is claimed _before_ the run. If the process crashes between the claim and the run, that event is not retried. We prefer this to at-least-once, because a duplicate notification is worse for users than a rare missed one, and normal failures are still recorded as `failed` runs.
- **Events without a `key`** are skipped and logged, since they can't be deduplicated.
- **Table growth:** one row per event per workflow. Rows are deleted with their workflow (`ON DELETE CASCADE`). If it grows too much, old rows can be purged later (providers rarely return events older than a few days).
