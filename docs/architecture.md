# Architecture

_Last updated: 2026-12-16_

## Overview
Volunteer Task Manager is a task list for volunteer coordinators. A React single-page app (hosted on Vercel) talks to a FastAPI JSON API (hosted on Render) over HTTPS with a bearer JWT. Each user sees only their own tasks. Two optional AI helpers call OpenAI: one suggests a category for a task, the other turns free-text notes into a new task, both behind a per-user daily quota. A read-only demo account can be enabled for public visitors.

```mermaid
flowchart LR
    Browser["React SPA<br/>(Vite, Vercel)"] -->|"HTTPS JSON + Bearer JWT"| API["FastAPI app<br/>backend/main.py"]
    API --> AuthR["routers/auth.py<br/>/auth/register, /auth/login, /auth/demo"]
    API --> TasksR["routers/tasks.py<br/>/tasks CRUD + /tasks/totals"]
    API --> AiR["routers/ai.py<br/>/tasks/{id}/ai-categorize, /tasks/extract"]
    AuthR --> RL["rate_limit.py<br/>(in-memory, per route and IP)"]
    AiR --> Quota["ai_quota.py<br/>(AiUsage table)"]
    AiR --> AiC["ai_client.py"] -->|"gpt-4o-mini"| OpenAI[("OpenAI API")]
    AuthR & TasksR & AiR & Quota --> DB[("SQLite (default)<br/>or Postgres via DATABASE_URL")]
    Migr["migrate.py + Alembic<br/>(runs at startup)"] --> DB
```

## Tech stack
| Layer | Technology | Version | Notes |
|---|---|---|---|
| API | Python, FastAPI, Uvicorn | 3.13, ~=0.168, ~=0.57 | Pydantic ~=2.14 for schemas |
| Data | SQLAlchemy, Alembic | ~=2.1, ~=1.20 | 4 revisions (0001 to 0004) |
| Database | SQLite (default), Postgres | Postgres 16 in CI | `psycopg2-binary` driver |
| Auth | PyJWT (HS256), bcrypt | ~=2.10, ~=5.1 | 30 minute access token; demo tokens 15 minutes |
| AI | openai SDK | ~=3.69 | model `gpt-4o-mini`, optional |
| Frontend | React, React Router, Axios | 18.3, 7.18, 1.21+ | TypeScript 5 strict |
| Build and style | Vite, Tailwind CSS | 8.4, 3.4 | dev server proxies `/api` to port 8000 |
| Tests | pytest, Vitest + msw, Playwright + axe | Playwright 1.66 | e2e mocks the API |
| Hosting | Render (API), Vercel (SPA) | | `render.yaml`, `frontend/vercel.json` |
| CI | GitHub Actions | | `.github/workflows/ci.yml`, actions pinned by SHA |

## Modules
| Module / path | Responsibility | Depends on | Tests |
|---|---|---|---|
| `backend/main.py` | App factory, CORS, lifespan (runs migrations unless `AUTO_MIGRATE=0`, then seeds the demo user when demo variables are set), router wiring | routers, `migrate.py` | `backend/tests/` (app via TestClient) |
| `backend/routers/auth.py` | Register and login (both rate limited), demo login (not rate limited) | `auth.py`, `rate_limit.py`, `demo.py` | `test_auth*`, rate limit tests |
| `backend/routers/tasks.py` | Task CRUD, status filter, paging, totals | `deps.py`, `models.py`, `schemas.py` | `test_tasks.py` |
| `backend/routers/ai.py` | AI categorise and extract endpoints | `ai_client.py`, `ai_quota.py` | AI tests with a fake client |
| `backend/auth.py` | Password hashing, JWT create and decode, `SECRET_KEY` fail-fast | PyJWT, bcrypt | auth tests |
| `backend/deps.py` | `get_current_user`, `WritableUser` (blocks demo writes), `get_owned_task` (404 for others) | `auth.py`, `database.py` | covered via routers |
| `backend/rate_limit.py` | In-memory register and login attempt limit per route and client IP, optional proxy header trust | env config | rate limit tests |
| `backend/ai_quota.py` | Atomic per-user daily AI quota with refund | `AiUsage` model | quota tests |
| `backend/task_status.py` | Single source of the status contract (`pending`, `in_progress`, `completed`) | none | `test_status_contract.py` checks the frontend copy |
| `backend/database.py`, `models.py`, `schemas.py` | Engine and session, ORM models, Pydantic schemas | SQLAlchemy, Pydantic | indirect |
| `backend/migrate.py`, `backend/migrations/` | Alembic CLI wrapper (`--check`), revisions | Alembic | `test_migrations.py` (also on Postgres in CI) |
| `backend/seed_demo.py`, `demo.py` | Seed and identify the read-only demo workspace | models | demo tests |
| `frontend/src/services/api.ts` | Axios client, token header, 401 handling, task paging | Axios | `getTasks.test.ts` |
| `frontend/src/context/` | `AuthContext`, `TasksContext` (task state, optimistic updates) | `api.ts` | `tasksContext.test.tsx` |
| `frontend/src/pages/` | Landing, Login, Register, Dashboard, TaskDetail | context, components | `dashboard.test.tsx`, others partial |
| `frontend/src/components/` | auth (`ProtectedRoute`), layout, tasks (cards, AI panel), ui primitives | context | `aiPanel.test.tsx` |
| `frontend/e2e/` | Playwright flows with mocked API and axe checks | Playwright | 2 tests |

## Data flow
1. **Sign in.** `Login.tsx` posts to `/auth/login` (rate limited per route and IP). The API checks the bcrypt hash and returns a JWT. The SPA stores it in `localStorage` and `api.ts` sends it as `Authorization: Bearer` on every request; a 401 clears it and sends the user back to login.
2. **Work with tasks.** `TasksContext` loads every page of `/tasks` with `limit` and `offset` (`frontend/src/services/api.ts:105-113`); the dashboard computes status counts and the filter on the client (`Dashboard.tsx:42-47`). The API also offers a `status` filter and `/tasks/totals`, which the SPA does not use yet (issue #59). Create, update and delete go through `WritableUser` and `get_owned_task`, so demo users cannot write and other users' tasks return 404.
3. **AI helpers.** `/tasks/{id}/ai-categorize` and `/tasks/extract` validate the request, then charge the user's daily quota in `ai_usage` inside the handler, then call OpenAI through `ai_client.py` (one model constant `AI_MODEL`, one SDK retry, capped `max_tokens`). Any failure after the charge refunds it on the same day. Without `OPENAI_API_KEY` the endpoints report AI as unavailable.

## Data model
- `users`: id, email (unique, case-insensitive since revision 0004), hashed_password, is_active, is_demo.
- `tasks`: id, title, description, status (one of the three contract values, enforced by a CHECK constraint, default `pending`), owner_id (FK to users; nullable, no index yet).
- `ai_usage`: (user_id, day) primary key, count. One row per user per day.
- Schema history lives in `backend/migrations/versions/` (0001 initial, 0002 status contract, 0003 AI quota, 0004 case-insensitive email).

## External services and config
| Service | Used for | Config (env var names only) |
|---|---|---|
| Database | Persistence | `DATABASE_URL`, `AUTO_MIGRATE` |
| Auth | JWT signing and lifetime | `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES` |
| Rate limit | Register and login throttling behind a proxy | `AUTH_RATE_LIMIT`, `AUTH_RATE_WINDOW_SECONDS`, `TRUST_PROXY_HEADERS`, `TRUSTED_PROXY_HOPS` |
| OpenAI | AI categorise and extract | `OPENAI_API_KEY`, `AI_DAILY_LIMIT` |
| Demo workspace | Public read-only sample | `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`, `DEMO_PUBLIC` |
| CORS | Allowed SPA origins | `CORS_ORIGINS` |
| Frontend (build time) | API location, demo button | `VITE_API_URL`, `VITE_DEMO_ENABLED` |

## Running and deploying
- Locally: create a venv, `pip install -r backend/requirements-dev.txt`, set `SECRET_KEY` in `.env`, run `uvicorn backend.main:app --reload`. In `frontend/`, `npm ci` then `npm run dev` (port 5173, `/api` proxied to 8000).
- Deploy: Render builds the API from `render.yaml` (free plan, SQLite on ephemeral disk unless `DATABASE_URL` points at Postgres). Vercel builds the SPA from `frontend/`. Full runbook in `docs/DEPLOY.md`.

## Known limits
- The register and login rate limit is in process memory: it resets on restart and is per worker.
- Migrations run in every worker at startup with no lock; safe on one worker, racy on several.
- The dashboard loads every page of tasks before rendering (issue #59).
- No index on `tasks.owner_id`, which every task query filters on, while unused b-tree indexes exist on `tasks.title` and `tasks.description` (`backend/models.py:32-33`). The description index covers a 5000-character column, which Postgres may reject for long, poorly compressible values.
- Two backend tests that fake legacy rows only run on SQLite (`sqlite_only`); everything else runs on SQLite and, in CI, on Postgres 16.
