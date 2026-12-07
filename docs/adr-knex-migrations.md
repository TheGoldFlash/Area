# ADR: Use Knex for migrations and database access

- **Status:** Proposed (change to Accepted once the team agrees)
- **Date:** 2026-12-07
- **Issue:** #7 (DB1: Migration tooling and users table)

## Context

The backend (Node.js 22, Express 5, plain JavaScript ESM) needs to talk to PostgreSQL 16. We need:

- versioned schema migrations that run the same way on every machine, in Docker and in CI;
- a way to write queries without concatenating SQL strings by hand;
- easy access to Postgres-specific features, mainly JSONB, because workflow definitions, node inputs and outputs are stored as JSON.

The team has 4 people and the MVP is due on December 14, so the tool must be quick to learn.

## Options considered

| Option                 | What it is                       | Main issue for us                                                                                      |
| ---------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Knex**               | Query builder + migration runner | No type safety                                                                                         |
| Prisma                 | ORM with its own schema language | Code generation step, engine binary in the Alpine image; most of its value comes from TypeScript types |
| Drizzle                | Typed query builder / ORM        | Designed around TypeScript; little benefit in plain JS                                                 |
| node-pg-migrate + `pg` | Migrations only                  | Every query is raw SQL                                                                                 |
| Raw `pg` + SQL files   | No library                       | We would have to write our own migration runner                                                        |

## Decision

Use **Knex** (with the `pg` driver) for both migrations and queries.

- Migrations live in `backend/migrations/`; config is in `backend/knexfile.js` and reads `DATABASE_URL`.
- The server runs `db.migrate.latest()` at start-up, before `app.listen`, so `docker compose up` always brings the schema up to date.
- Rollback: `npm run migrate:rollback -w backend`.
- For Postgres-specific features (JSONB operators, functional indexes) we use `knex.raw()`.

## Why

- **Plain JS, no build step.** Fits our ESM JavaScript backend as-is. No code generation and no extra binaries in the Docker image.
- **One tool for two jobs.** Migrations and queries share the same config and connection.
- **Fits a JSONB-heavy schema.** An ORM's model layer adds little when most data is JSON; a thin query builder plus `knex.raw()` is simpler.
- **Easy to learn.** Its chainable API reads like SQL, so the whole team can use it right away.

## Consequences

- **Positive:** every schema change is a versioned file in git; migrations run automatically in Docker; any teammate can add a table with `npm run migrate:make -w backend <name>`.
- **Negative:** no compile-time checks on column names or query results; Knex is mature but less actively developed than newer tools.
- **Revisit if:** the backend moves to TypeScript. Drizzle would then be worth re-evaluating, and the existing migrations could be kept as SQL history.
