# PR #2: docs: add technology recommendation document with decision matrices a…

| | |
|---|---|
| Author | TheGoldFlash |
| Branch | `docs/starting-documentation` into `main` |
| Opened | 2026-12-01T09:02:04Z |
| Merged | 2026-12-01T09:04:41Z by TheGoldFlash |
| Labels | docs |

## Description

## Summary

Add the initial AREA documentation and a draft issue backlog for the Plan, MVP, and Final milestones. Record the team's choices of React with Vite, Node.js, and PostgreSQL.

## Linked issue

<!-- Add Closes #<number> once the linked issue is confirmed. -->

## Type of change

- [ ] Feature
- [ ] Bug fix
- [ ] Refactor
- [x] Docs
- [ ] CI / build / tooling

## Changes

- Add `README.md` with the project overview, planned components, MVP scope, and contributors.
- Add `docs/technology-recommendation.md` with the decision matrices, selected technologies, trade-offs, and planned implementation tools.
- Add `area-issues.md` with draft issues grouped by milestone, including goals, acceptance criteria, and dependencies where applicable.

## How to test

1. Open `README.md` and follow the link to the technology recommendation.
2. Open the decision matrices and check that they match the documented technology choices.
3. Review `area-issues.md` and check that the draft issues are grouped under the intended milestones.

## Author notes

The persistence scores are preliminary. Prototype results, the HTTP framework, the data access layer, and the Android stack still need to be documented. Confirm the catalogue feature list before creating the draft issues on GitHub.

## Checklist

- [x] Branch and commits follow the conventions
- [ ] `npm run lint` and `npm run format:check` pass
- [ ] `docker compose up --build` works
- [x] Docs or `.env.example` updated if needed

## Commits

- `e1fbb52` docs: add technology recommendation document with decision matrices a…
- `a3e6be5` Merge branch 'main' into docs/starting-documentation

## Files changed

- `README.md` (+1 -1)
- `docs/area-issues.md` (+2173 -0)
- `docs/technology-recommendation.md` (+24 -0)

## Reviews

- ChifuyuOnWish: APPROVED
