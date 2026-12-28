# Volunteer Task Manager

[![CI](https://github.com/yehorm14/volunteer-task-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/yehorm14/volunteer-task-manager/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-green.svg)](LICENSE)
![Python 3.13](https://img.shields.io/badge/python-3.13-blue?logo=python&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)

A task manager for volunteer coordinators, with optional GPT-4o-mini helpers for categorising tasks and turning notes into tasks.

**Live demo: [volunteer-task-manager.vercel.app](https://volunteer-task-manager.vercel.app)**. Choose **Try the sample workspace** to look around without an account (read-only; the free API can take about a minute to wake up).

![The task list, grouped into To do, In progress and Done](docs/images/dashboard.png)

## Why it is useful

- Keeps volunteer assignments in one place instead of scattered notes.
- Each account sees only its own tasks.
- Free-text notes become a structured task in one step.

## Features

- Register and log in with email and password (at least 8 characters, bcrypt hashes, JWT bearer tokens). Emails are validated and stored lower-case, so login ignores case and `A@x.com` and `a@x.com` are one account.
- Create, view, edit and delete tasks with `pending`, `in_progress` and `completed` status (the API rejects anything else; sending `description: null` clears the description).
- A list grouped by status, a drag-and-drop board, search, Undo, and optimistic updates that roll back on failure.
- Ownership checks on every task route; another user's task returns 404.
- AI categorise: one-word category and short explanation for a task.
- AI extract: saves a task parsed from free-text notes using structured output.
- AI is optional: the AI features are off without `OPENAI_API_KEY`; those two endpoints return 503 and the UI shows a notice. Everything else works.
- Abuse limits: `/auth/login`, `/auth/register` and `/auth/demo` allow 5 requests per minute per IP (429 after that), and one IP can create at most 20 accounts per 24 hours. Each user gets 20 AI calls per UTC day across both AI endpoints, and the whole site at most 300 (429 after that, counted in the database). All are configurable; see `AUTH_RATE_LIMIT`, `REGISTER_DAILY_LIMIT`, `AI_DAILY_LIMIT`, `AI_GLOBAL_DAILY_LIMIT` and `TRUST_PROXY_HEADERS` in [docs/DEPLOY.md](docs/DEPLOY.md).

## How it works

```mermaid
flowchart LR
    SPA["React SPA<br/>(Vite, TypeScript)"] -->|"JSON over HTTPS<br/>Bearer JWT"| API
    subgraph API["FastAPI"]
        direction TB
        R1["auth router"]
        R2["tasks router"]
        R3["ai router"]
    end
    R1 --> DB[("SQLAlchemy<br/>SQLite or Postgres")]
    R2 --> DB
    R3 --> DB
    R3 -.->|"optional, needs OPENAI_API_KEY"| OAI["OpenAI gpt-4o-mini"]
```

- React app (Axios) calls a FastAPI app split into `auth`, `tasks` and `ai` routers.
- SQLAlchemy stores users and tasks in SQLite, or Postgres via `DATABASE_URL`. Alembic migrations (`backend/migrations`) build and upgrade the schema at startup; see [docs/DEPLOY.md](docs/DEPLOY.md).
- The OpenAI client is created on first use, so the API starts without a key.
- The API refuses to start if `SECRET_KEY` is missing, is the `change-me` placeholder, or is under 16 characters.

## API endpoints

Interactive docs are served at `/docs`. All task routes act only on the signed-in user's own tasks.

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/` | no | Welcome message |
| POST | `/auth/register` | no | Create an account (password 8 to 72 bytes) |
| POST | `/auth/login` | no | Exchange email and password (form-encoded) for a JWT |
| GET | `/tasks` | yes | List your tasks |
| POST | `/tasks` | yes | Create a task |
| GET | `/tasks/{task_id}` | yes | Get one task |
| PATCH | `/tasks/{task_id}` | yes | Update title, description or status |
| DELETE | `/tasks/{task_id}` | yes | Delete a task |
| POST | `/tasks/{task_id}/ai-categorize` | yes | AI category and short explanation (503 without a key) |
| POST | `/tasks/extract` | yes | Create a task from free-text notes sent as JSON `{"notes": "..."}` (503 without a key) |

## Tech stack

- Backend: Python 3.13, FastAPI, SQLAlchemy, PyJWT, bcrypt, Pydantic v2
- Frontend: React 19, TypeScript, Vite, React Router, dnd-kit
- Data and AI: SQLite, OpenAI `gpt-4o-mini`
- Tooling: pytest, GitHub Actions

## Run locally

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements-dev.txt
cp .env.example .env   # set SECRET_KEY (required); OPENAI_API_KEY is optional
uvicorn backend.main:app --reload
```

In a second terminal, use Node.js 22.12 or later on the Node 22 line used by CI:

```bash
cd frontend && npm ci && npm run dev
```

Open `http://localhost:5173`. The API runs on port 8000 with docs at `/docs`. Data is stored in `backend/volunteer.db`. Environment variables and deployment are in [docs/DEPLOY.md](docs/DEPLOY.md).

### Task reads

Both endpoints use the signed-in account from the bearer token.

- `GET /tasks?limit=100&offset=0&status=in_progress` returns a task array ordered by ID. The optional `status` accepts `pending`, `in_progress` or `completed`. The API applies it before pagination. Omit it to page through all tasks.
- `GET /tasks/totals` returns totals across the account's full list, for example `{"total":3,"by_status":{"pending":2,"in_progress":1,"completed":0}}`. All three supported statuses appear even when their counts are zero.

### Sample workspace (read-only, optional)

A deployment can offer a "Try the sample workspace" button: visitors see eight made-up sample tasks across all three statuses without an account, real notes or AI credentials, and cannot change anything. It is off unless you set `DEMO_USER_EMAIL` and `DEMO_PUBLIC=1` on the API and build the frontend with `VITE_DEMO_ENABLED=true`; see [Public sample workspace](docs/DEPLOY.md#public-sample-workspace). The public demo runs at **[volunteer-task-manager.vercel.app](https://volunteer-task-manager.vercel.app)** (frontend on Vercel, API on the Render free plan). The API sleeps when idle, so the first visit after a quiet spell can take about a minute.

### Demo account (optional)

To get a ready-made login with a few sample tasks, set both variables in `.env`:

```bash
DEMO_USER_EMAIL=demo@example.com
DEMO_USER_PASSWORD=demo-password   # at least 8 characters; use something else if the API is public
```

The user is created at startup, or on demand with `python -m backend.seed_demo`. Running it again changes nothing. Leave the variables unset to skip it.

## Tests

Backend tests run with `python -m pytest` from the repo root. They use an in-memory SQLite database per test and never read `.env`. They cover:

- Auth: registration, duplicate emails, password length rules (8 characters minimum, 72 bytes maximum), login, JWT validity, rejected tokens.
- Tasks: create, list, update and delete, plus ownership checks (another user gets 404) and auth required on every route.
- AI endpoints: 503 without a key, categorise and extract with a mocked OpenAI client, refusals, retries and provider errors.
- Rate limits: the 6th login in a minute and the 21st AI call in a day answer 429, windows and UTC day rollover use a fake clock, proxy IP handling, shared and per-user quota.
- Config: `SECRET_KEY` validation, `.env` loading only from the real entry point, CORS origin parsing, database URL normalisation.
- Demo seeding: creation, idempotency and startup seeding.
- Public sample workspace: off by default, passwordless token, three statuses visible, every write and both AI endpoints answer 403, real accounts unaffected.

By default every test uses SQLite and needs no services. Set `TEST_DATABASE_URL` (a Postgres server where the user may create databases) to run the whole suite on Postgres: the API tests share one throwaway database whose tables are recreated for each test, and the migration tests also run on Postgres with a uniquely named database per test. Two tests that fake legacy rows with SQLite PRAGMAs are marked `sqlite_only` and skipped there.

CI (`.github/workflows/ci.yml`) runs `ruff check .` and the backend tests, a Postgres job (migrations through the CLI, then the whole backend suite against a Postgres 16 service), then on the frontend `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, the Playwright e2e tests and `npm run build`.

### Frontend tests

```bash
cd frontend && npm ci && npm test
```

The browser test runs against the local Vite app with mocked task requests. Run `npx playwright install chromium` and `npm run test:e2e` from `frontend`. CI runs the same tests. They check accessibility with axe, keyboard focus in dialogs, dragging on the board and a 320px screen.

Vitest, Testing Library and msw run the real app in jsdom against an in-memory fake of the API. Nothing touches a live backend, provider or database, and any request a test has not mocked fails the test. They cover sign-in, creating, status changes, Undo, filtering, searching and deleting tasks, legacy statuses, a failed status change, delete and create (the list is restored and the user is told why), a failed load, a stale list response, overlapping edits, registration (success, taken email, validation error), the landing page with and without the sample-workspace button, opening and editing a task, and returning to the requested page after sign-in.

## Limitations

- The password rules are length only; there is no email verification or password reset.
- AI endpoints are tested with a mocked OpenAI client only.

## Licence

MIT. See [LICENSE](LICENSE).

## Upgrading: case-duplicate emails (migration 0004)

Migration 0004 trims surrounding whitespace from stored emails, lower-cases them, and adds a unique index on `lower(email)`. If existing accounts differ only by whitespace or case, the oldest one (lowest id) keeps the normalised address. Each other one is deactivated and renamed to `<local>+duplicate-<id>@<domain>`, with an extra numeric suffix when the alias is already taken. It keeps its tasks and password, nothing is deleted, and each rename is logged as a warning during the migration. Review those accounts afterwards and merge or remove them by hand. Downgrading drops the index while keeping the stored email spellings from the migration.

For an existing public demo, run migration 0004 with its current `DEMO_PUBLIC` and `DEMO_USER_EMAIL` settings. The migration retains the demo designation only for the exact old account if it stays active. If that account is deactivated as a duplicate or was not designated during migration, set `DEMO_USER_EMAIL` to a fresh unused address and restart to seed a new sample workspace. The public endpoint returns `503` until a designated demo account is available.

Sign-in tokens now carry the user id (`uid` claim) and the API checks that the id and email subject identify the same active account. Tokens issued before this deploy have no `uid`, so every existing session is signed out once and users log in again. This also stops an old token for a renamed duplicate account from resolving to the surviving account.

Note: the `compare_metadata` check in `backend/tests/test_migrations.py` only compares the `lower(email)` expression index meaningfully on Postgres (SQLite reflection skips expression indexes), so rely on the Postgres CI job for it.
