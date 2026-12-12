# AREA

Automation platform for developers: connect actions to reactions, build your own automations or pick ready-made ones, organized by project.

## Stack

Node.js (Express) backend, React (Vite) web client, PostgreSQL, Docker Compose.

## Getting started

```sh
git clone git@github.com:TheGoldFlash/Area.git
cd Area
./setup.sh
cp .env.example .env
docker compose up --build
```

- Server: http://localhost:8080/health
- Web client: http://localhost:8081

Rerun `./setup.sh` after any pull that changes it.

## Conventions

- Branches: `feat/<issue>-<name>` for features, `<type>/<name>` otherwise (`fix`, `docs`, `refactor`, `chore`...)
- Commits: `<type>(<scope>): <description>`, scope optional
- Every PR uses the template and fills **Author notes**, which go to the `pr-archive` branch on merge.

## Scripts

| Command                   | What it does                            |
| ------------------------- | --------------------------------------- |
| `npm run lint`            | ESLint on every workspace               |
| `npm run format`          | Format everything with Prettier         |
| `npm run format:check`    | Check formatting without changing files |
| `npm run dev -w backend`  | Backend with auto-reload                |
| `npm run dev -w frontend` | Vite dev server                         |

### Web client API URL

The web client uses `/api` by default. Vite proxies local development requests to
`http://localhost:8080`, and the Compose web container proxies them to the
backend service. Set `VITE_API_URL` in `frontend/.env.local` before starting Vite
or building the frontend to use a different API URL. A different origin must
allow the web client's origin through CORS.
