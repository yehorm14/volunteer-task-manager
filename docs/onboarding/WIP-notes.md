# Onboarding work in progress (paused 2026-12-15)

Paused by the owner after Step 1 (mapping) and Step 3 (issue triage). Commit base: `25260cd`.

## Status of the onboarding run
- Done: preflight, codebase mapping (5 mappers), existing-issue triage, `CLAUDE.md`, `.claude/dev-team.env`.
- Not done: baseline run (not approved yet), `docs/architecture.md`, `docs/engineering.md`, ADRs, `DIAGNOSIS.md`, `issue-triage.md`, `PROGRESS.md`, senior advisor review, owner checkpoint.
- Resume: rerun `/dev-team:onboard` on branch `dev-team/onboard`; these notes replace the mapping step.

## Stack and commands
- Backend: Python 3.13, FastAPI ~=0.162, SQLAlchemy ~=2.1, Alembic ~=1.20 (revisions 0001 to 0004), Pydantic v2, PyJWT HS256 (30 min), bcrypt, openai ~=3.46 (`gpt-4o-mini`). SQLite default, Postgres via `DATABASE_URL`.
- Frontend: React 18.3, React Router 7.18, Axios 1.21, Vite 8.4, TS 5.9 strict, Tailwind 3.4, Vitest + msw, Playwright + axe.
- Hosting: Render (API, `render.yaml`), Vercel (SPA, `frontend/vercel.json`). Migrations run at startup unless `AUTO_MIGRATE=0`.
- Install: `pip install -r backend/requirements-dev.txt`; `cd frontend && npm ci`.
- Tests: `python -m pytest -q` (about 119 test functions in 11 files); `cd frontend && npm run typecheck && npm test && npm run build` (about 29 Vitest tests in 7 files); `npm run test:e2e` (2 Playwright tests, API mocked).
- CI (`.github/workflows/ci.yml`): backend pytest on SQLite; Postgres 16 job runs migrate CLI and `test_migrations.py` only; frontend typecheck, test, e2e, build. Actions SHA-pinned.
- No linter or formatter on either side (no ruff, mypy, ESLint, Prettier).

## Existing open issues (recommendation only, nothing changed)
| # | Title | Verdict | Note |
|---|---|---|---|
| 59 | Render the first task page immediately and preserve accurate dashboard totals | keep | `frontend/src/services/api.ts:106-115` still loops over every page |
| 62 | Combine task-status counts and filters into one accessible control | keep | `Dashboard.tsx` still has separate cards and filter tabs |
| 64 | Charge AI quota after request validation | keep | `routers/ai.py` charge is still a dependency |
| 65 | Keep late task updates from overwriting newer status changes | keep | `TasksContext.tsx:93` applies responses as they arrive |
Open PR #66 (draft): dependency refresh; overlaps any dependency-bump work.

## Findings (non-sensitive), by severity
### Medium
- `tasks.owner_id` has no index, and there is no `(owner_id, status)` index, yet every list, totals and get query filters on it (`backend/models.py:37`, migration 0001).
- Dependabot watches only `github-actions`; no pip or npm ecosystem (`.github/dependabot.yml`). No Python lockfile.
- No lint, format or Python type check in CI; a stale `eslint-disable` comment in `TasksContext.tsx:63`.
- Backend behaviour is tested on SQLite only; Postgres CI runs just `test_migrations.py` (`ci.yml:65`).
- No security headers on the API or Vercel (no CSP, HSTS, X-Content-Type-Options).
- Every worker runs migrations at startup with no lock (`main.py:23`, documented in DEPLOY.md).
- OpenAI calls have no `max_tokens`; extract can make up to about 6 HTTP calls at 15 s each (`routers/ai.py:73-112`); model name hard-coded twice.
- `TaskCard.tsx:33-40` is a clickable div, so keyboard users cannot open a task; dashboard delete has no confirmation, unlike TaskDetail.
### Low
- AI quota not refunded on refusal or empty parse; `categorize` gives 500 without a refund on unexpected errors (`routers/ai.py:44-48, 88-96`).
- Invalid `AI_DAILY_LIMIT` or `AUTH_RATE_LIMIT` fails at request time, not startup.
- `Login.tsx:35` renders a 422 `detail` array directly; `TaskDetail.tsx:38` maps every error to "Task not found".
- Doc drift: README says 124 backend tests; DEPLOY.md revision table lists only 0001 and 0002; `vite.config.ts:7` mentions Vite 5.
- `owner_id` nullable with no `ondelete`; free-text index on `tasks.description`; unused `TokenData` schema; migrations 0002 and 0004 import live app code or env.
- CI: no `timeout-minutes` or `concurrency`, Playwright browsers not cached, tsc runs twice; no Node version pinned for Vercel.
- Frontend tests missing for Login, Register, Landing, TaskDetail, ProtectedRoute.
- `.gitignore` ignores `Claude.md` (matches `CLAUDE.md` on macOS) and `.claude/`; those files were added with `git add -f`.

## Security
Security findings were shared privately with the owner (kept in a gitignored local file).

## Strengths
Fail-fast `SECRET_KEY` check; owner-scoped 404s; read-only demo enforced in one dependency plus a token claim; atomic AI quota with refund on the charged day; data-preserving migrations with `--check`; tests isolated from `.env` with fake clocks and msw; status contract test between backend and frontend; axe check in e2e; detailed DEPLOY.md; no secrets found in git history.

## Candidate new issues (not created, not yet ranked by the advisor)
1. Index `tasks.owner_id` and `(owner_id, status)` (type:tech-debt, schema change, needs advisor)
2. Add pip and npm to Dependabot (type:security, haiku)
3. Add ruff and ESLint to CI (type:tech-debt, sonnet)
4. Run the full backend suite on Postgres in CI (type:test, sonnet)
5. Security headers on API and Vercel (type:security, sonnet)
6. Refund AI quota on refusal and unexpected errors; coordinate with #64 (type:bug, sonnet)
7. Bound OpenAI calls: max_tokens, retry budget, configurable model (type:tech-debt, sonnet)
8. Keyboard-accessible task cards and consistent delete confirmation (type:bug, sonnet)
9. Login 422 handling and TaskDetail error mapping (type:bug, haiku)
10. Frontend tests for auth pages and TaskDetail (type:test, sonnet)
11. Fix doc drift in README, DEPLOY.md, vite config comment (type:docs, haiku)
12. CI hygiene: timeouts, concurrency, Playwright cache, Node pin (type:tech-debt, haiku)
