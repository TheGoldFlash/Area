# PR #1: chore: added docker setup

| | |
|---|---|
| Author | ChifuyuOnWish |
| Branch | `chore/project-setup` into `main` |
| Opened | 2026-11-30T22:45:17Z |
| Merged | 2026-12-01T08:55:54Z by ChifuyuOnWish |
| Labels | docs, ci, docker |

## Description

## Summary
Adds the local Docker stack, the main CI workflow, and the PR and issue templates on top of the initial hooks and Node setup.

## Linked issue
None, initial project setup.

## Type of change
- [ ] Feature
- [ ] Bug fix
- [ ] Refactor
- [x] Docs
- [x] CI / build / tooling

## Changes
- Minimal Express backend with a `/health` route
- Dockerfiles for the backend and the web client, plus `docker-compose.yml` with Postgres
- `.env.example` and `.dockerignore`
- CI workflow: branch and commit checks, Prettier and ESLint, Docker build with health check, mirror to the Epitech repo on `main`
- PR template and feature and bug issue forms
- Removed the `dev` branch from hooks and CI, since only `main` is used

## How to test
1. `./setup.sh`
2. `cp .env.example .env`
3. `docker compose up --build`
4. Open `http://localhost:8080/health`, it should return `{"status":"ok"}`
5. Open `http://localhost:8081`, it should show the Vite page

## Author notes
- The repo's default branch was briefly `chore/project-setup` and got renamed to `main`, so the first setup commit (hooks, Node workspaces, Prettier, ESLint) landed on `main` without review.
- The mirror job needs two secrets set by the repo admin: `MIRROR_URL` and `MIRROR_SSH_KEY`. Until then it will fail on `main`.
- The PR archive workflow comes in a follow-up PR.

## Checklist
- [x] Branch and commits follow the conventions
- [x] `npm run lint` and `npm run format:check` pass
- [x] `docker compose up --build` works
- [x] Docs or `.env.example` updated if needed

## Commits

- `928fa5a` chore: added docker setuo
- `3ff4b04` chore: added CI to run app and test lint
- `479398c` chore: added PR archive workflow and readme

## Files changed

- `.dockerignore` (+5 -0)
- `.env.example` (+3 -0)
- `.githooks/pre-commit` (+1 -1)
- `.githooks/pre-push` (+1 -1)
- `.github/ISSUE_TEMPLATE/bug.yml` (+21 -0)
- `.github/ISSUE_TEMPLATE/config.yml` (+1 -0)
- `.github/ISSUE_TEMPLATE/feature.yml` (+23 -0)
- `.github/pull_request_template.md` (+38 -0)
- `.github/workflows/ci.yml` (+76 -0)
- `.github/workflows/pr-archive.yml` (+69 -0)
- `.prettierrc` (+1 -1)
- `README.md` (+38 -0)
- `backend/Dockerfile` (+10 -0)
- `backend/eslint.config.js` (+1 -1)
- `backend/package.json` (+7 -2)
- `backend/src/index.js` (+12 -0)
- `docker-compose.yml` (+37 -0)
- `frontend/Dockerfile` (+12 -0)
- `frontend/README.md` (+4 -6)
- `frontend/eslint.config.js` (+8 -8)
- `frontend/src/App.css` (+2 -4)
- `frontend/src/App.tsx` (+13 -33)
- `frontend/src/index.css` (+2 -4)
- `frontend/src/main.tsx` (+5 -5)
- `frontend/tsconfig.json` (+1 -4)
- `frontend/vite.config.ts` (+3 -3)
- `package-lock.json` (+832 -3)

## Reviews

- TheGoldFlash: APPROVED
