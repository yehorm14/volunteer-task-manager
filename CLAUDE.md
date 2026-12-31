# Volunteer Task Manager

A task manager for volunteer coordinators (FastAPI + React), with optional OpenAI helpers that categorise tasks and turn free-text notes into tasks.

## Read first
- `PROGRESS.md`: where things stand and what is next. Read before doing anything.
- `docs/map.md`: what exists and where. Look here before writing anything new.
- `docs/features.md`: how to run the app and see each feature work.
- `docs/diagrams/`: what happens at runtime.
- `docs/architecture.md`: stack, configuration and known limits.
- `docs/engineering.md`: branch rules, testing, definition of done, security.
- `docs/design.md`: how the app looks and behaves. Read before changing any screen.
- `docs/decisions/`: architecture decision records (ADRs). Do not contradict an accepted ADR without a new one.
- `docs/DEPLOY.md`: environment variables, deployment, migrations runbook.

## Commands
- Install: `python3.13 -m venv .venv && source .venv/bin/activate && pip install -r backend/requirements-dev.txt` and `cd frontend && npm ci` (Node 22)
- Run locally: `uvicorn backend.main:app --reload` (needs `SECRET_KEY` in `.env`) and `cd frontend && npm run dev` (port 5173, `/api` proxied to 8000)
- Test (full suite): `python -m pytest -q` (backend), `cd frontend && npm run typecheck && npm test && npm run build` (frontend), `cd frontend && npm run test:e2e` (Playwright, API mocked)
- Test (one area): `python -m pytest -q backend/tests/test_tasks.py` or `cd frontend && npx vitest run src/test/<file>`
- Lint: `ruff check .` (backend, `ruff check . --fix` fixes imports) and `cd frontend && npm run lint` (ESLint). CI runs both. Formatting is not enforced.
- Migrations: `python -m backend.migrate` and `python -m backend.migrate --check` (also run at startup unless `AUTO_MIGRATE=0`)
- Everything that must pass before a merge: `devteam check` (settings in `.claude/dev-team.json`, needs `uv` and Node 22)

## Rules
- Never commit to or push `main` or `dev`. Work on `task/*` branches from `dev`, made with `devteam task new`.
- Test in stages: run the tests for what you changed first, the full suite once before review.
- No secrets in code, logs or commits. Config comes from environment variables (see `.env.example` and `docs/DEPLOY.md`).
- Schema changes go through a new Alembic revision in `backend/migrations/versions/`; never edit an old revision.
- Task statuses live in `backend/task_status.py`; `backend/tests/test_status_contract.py` keeps the frontend in sync.
- Write routes use `WritableUser` (demo accounts are read-only); task lookups use `get_owned_task` (404 for other users).
- Keep changes scoped to the task. Note other problems as follow-ups instead of fixing them on the side.
- Dates as YYYY-MM-DD. No em dashes in docs.
- This repo is public: exploitable security findings never go in issues or committed files.

## Workflow
This repo uses the dev-team plugin: `/dev-team:start-lead` to begin a session, `/dev-team:sprint` to work through the plan, `/dev-team:handoff` to end it. A builder works on `task/*`, a verifier runs the result, and the integrator merges it into `dev` through a pull request once it is tested with the newest `dev`. High-risk work waits for the owner to type `/dev-team:approve <task>`.
