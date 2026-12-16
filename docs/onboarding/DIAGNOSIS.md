# Diagnosis: Volunteer Task Manager

_Date: 2026-12-16. Commit: 9d1ec74. Reviewed by the senior advisor: yes (2026-12-16)._

## Summary
A small, well-kept FastAPI and React app with a green test suite (159 backend, 29 unit, 2 e2e), careful migrations and a detailed deployment runbook. Correctness and access control look solid: ownership checks, a read-only demo and an atomic AI quota are all tested. The biggest gaps are in the safety net around the code: no linter or formatter, no pip or npm Dependabot updates, and backend behaviour tested only on SQLite while production uses Postgres, which hides a likely Postgres-only failure on long task descriptions. The most valuable next steps are the private security items shared with the owner, fixing the `tasks` indexes, and automated dependency updates.

## Scorecard
| Area | Rating (good / ok / weak / missing) | One-line reason |
|---|---|---|
| Runs locally from the README | good | Install, run and test commands work; README test count is stale (124 vs 159) |
| Tests and coverage | good | 190 automated tests, all green; gaps in frontend auth pages and Postgres behaviour |
| Code structure | good | Clear routers, single status contract, shared dependencies for auth and ownership |
| Error handling | ok | Fail-fast config for `SECRET_KEY`; some frontend errors shown raw or mislabelled; some AI paths skip the quota refund |
| Security | ok | Good auth and ownership checks; no CSP; further findings shared privately with the owner |
| Dependencies | ok | Recently refreshed, 0 npm vulnerabilities; no pip or npm Dependabot, no Python lockfile |
| Documentation | ok | Detailed DEPLOY.md; minor drift in README, DEPLOY.md and a config comment |
| CI / automation | ok | Pinned actions and a Postgres job; no lint, no timeouts or concurrency, Postgres job runs only migration tests |
| Deployment | ok | Render and Vercel configs plus runbook; default blueprint uses SQLite that resets on deploy; health check skips the database |

## Baseline
Run on 2026-12-16 at commit 9d1ec74 (macOS, Python 3.13.18, Node 22).
- Install: worked. `npm ci` added 263 packages with 0 vulnerabilities. Note: `python3.13` is not on this machine's PATH; an existing Python 3.13.18 `.venv` was used for `pip install -r backend/requirements-dev.txt`.
- Tests:
  - `python -m pytest -q`: 159 passed, 0 failed, 5 warnings (SQLite cannot reflect the expression index `uq_users_email_lower`), 39 s.
  - `cd frontend && npm run typecheck`: passed, 1 s.
  - `cd frontend && npm test`: 29 passed in 7 files, 1.3 s.
  - `cd frontend && npm run build`: passed, 273 kB JS (89 kB gzip).
  - `cd frontend && npm run test:e2e`: 2 passed (Chromium headless), 2.8 s.
- Lint: not configured (no ruff, mypy, ESLint or Prettier). `npm run typecheck` is the only static check.

## Findings
Ordered by severity. Each has evidence (file:line or command output). Security findings that could be exploited are not listed here; they were shared privately with the owner.

### High
None found.

### Medium
1. **Indexes on `tasks` are wrong for the queries, and one may break writes on Postgres.** Every list, totals and single-task query filters on `owner_id` (and lists and totals on `status`), but there is no index for that. Instead there are unused b-tree indexes on `title` and `description`. The `description` index covers a column that accepts 5000 characters; Postgres limits the size of a b-tree entry and SQLite does not, so a long, poorly compressible (for example non-Latin) description is likely to return 500 on Postgres only. Not yet reproduced: the existing test uses `"a" * 5000`, which compresses well. Evidence: `backend/models.py:32-37`, `backend/migrations/versions/0001_initial_schema.py:35`, `backend/schemas.py:7`, `backend/tests/test_tasks.py:183`.
2. **Dependabot version updates cover only GitHub Actions.** No `pip` or `npm` ecosystem and no Python lockfile. Dependabot security updates may still be on in the repository settings (to confirm). Evidence: `.github/dependabot.yml`.
3. **No lint, format or Python type check.** Style is consistent by hand only; a stale `eslint-disable` comment exists with no ESLint installed. Evidence: `frontend/src/context/TasksContext.tsx:63`, `frontend/package.json`, `backend/requirements-dev.txt`.
4. **Backend behaviour tested on SQLite only.** The Postgres CI job runs `test_migrations.py` alone, and `backend/tests/conftest.py:65-72` hard-codes SQLite, so dialect differences (such as Medium 1) can reach production. Evidence: `.github/workflows/ci.yml:65`.
5. **No Content Security Policy.** `frontend/vercel.json` sets no CSP, which matters because the JWT lives in `localStorage` (ADR-003). Whether Vercel already adds HSTS is to be checked with `curl -I`.
6. **Task cards are not keyboard accessible, and dashboard deletes are not confirmed.** A clickable `div` opens the task, so keyboard users cannot; TaskDetail confirms deletes, the dashboard does not. Evidence: `frontend/src/components/tasks/TaskCard.tsx:33-40`, `frontend/src/pages/Dashboard.tsx:93`.

### Low
1. AI quota is not refunded when the model refuses or returns nothing usable, and `categorize` returns a 500 without a refund on unexpected errors. Evidence: `backend/routers/ai.py:44-48, 88-96`. Best fixed together with #64.
2. Invalid `AI_DAILY_LIMIT`, `AUTH_RATE_LIMIT` or `ACCESS_TOKEN_EXPIRE_MINUTES` values fail at request time, not at startup; a bad `ACCESS_TOKEN_EXPIRE_MINUTES` makes every login return 500 (`backend/auth.py:43`).
3. `Login.tsx:35` can render a 422 `detail` array directly; `TaskDetail.tsx:38` maps every error to "Task not found".
4. Doc drift: README says 124 backend tests (`README.md:116`, actual 159); the DEPLOY.md revision table lists only 0001 and 0002; `frontend/vite.config.ts:7` mentions Vite 5.
5. Migrations run unlocked at startup in every worker (`backend/main.py:24`). Low today because `render.yaml` runs one process on one instance and `docs/DEPLOY.md` documents the procedure; it becomes Medium if the API scales out.
6. OpenAI calls set no `max_tokens`, the clients are built without an explicit `max_retries` (`backend/ai_client.py:26,31`), so extract and categorize can retry several times at 10 to 15 s each, and the model name is hard-coded twice. Input size is already capped (`backend/schemas.py:115`). Evidence: `backend/routers/ai.py:33-43, 73-112`.
7. `categorize` may hold a database transaction open during the OpenAI call, because the quota commit expires the task and it is reloaded before the call (`backend/ai_quota.py:75`, `backend/routers/ai.py:40`). To verify.
8. The Render health check `/` does not touch the database (`render.yaml:8`, `backend/main.py:50-52`), so a broken database still reports healthy.
9. No password reset, password change or account deletion (personal data lifecycle).
10. Schema details: `owner_id` is nullable with no `ondelete`; an unused `TokenData` schema; migration 0002 imports `backend.task_status` and 0004 reads environment variables at migration time.
11. CI hygiene: no `timeout-minutes` or `concurrency`; no Node version pinned for Vercel.
12. Frontend test gaps: Register, Landing, TaskDetail load, edit and 404, and returning to the requested page after login. (Login success and failure, rate limiting, the signed-out redirect and TaskDetail delete failure are already covered.)
13. `.gitignore` ignores `Claude.md`, which matches `CLAUDE.md` because git runs with `core.ignorecase=true` on macOS, and `.claude/`; the onboarding `CLAUDE.md` and `.claude/dev-team.env` had to be added with `git add -f`.

## Strengths
- Fail-fast `SECRET_KEY` check; the app will not start with a missing signing key.
- Owner-scoped lookups return 404 for other users' tasks (`get_owned_task`).
- Read-only demo enforced in one dependency: a token claim that holds even if the environment changes, plus an environment-based account check.
- Atomic AI quota with refund on the charged day, stored in the database.
- Data-preserving migrations with adoption of pre-migration databases and a `--check` mode, tested on SQLite and Postgres.
- Tests isolated from `.env`, with fake clocks and msw; a contract test keeps backend and frontend statuses in sync; axe check in e2e.
- CI actions pinned by SHA; detailed `docs/DEPLOY.md`; no secrets found in git history.

## Recommended roadmap
Ordered by the senior advisor.
1. The two top-ranked security items shared privately with the owner.
2. Fix the `tasks` indexes: one `(owner_id, status)` index, drop the unused `title` and `description` indexes, with a 5000-character multibyte test on Postgres.
3. Add `pip` and `npm` to Dependabot.
4. Warn at startup when hosted without `DATABASE_URL`, and make the health check touch the database.
5. A Content Security Policy in `frontend/vercel.json`.
6. Run the full backend suite on Postgres in CI.
7. Then the quota fixes (#64 with the refund gaps), #65, keyboard access, and linting.

## Open questions for the owner
- Is the Render deployment running with Postgres (`DATABASE_URL`) or the ephemeral SQLite default?
- Does the Render dashboard override `render.yaml` (more workers or instances)? If not, the migration race stays Low.
- Are Dependabot security updates enabled in the repository settings?
- Is there a monthly budget limit on the OpenAI project?
- If the deployment uses Render's free Postgres, note that free databases expire after a limited period (to confirm on Render's current terms).
- Is the public demo (`DEMO_PUBLIC`) enabled on the live site?
- Who are the intended users: a single coordinator per account, or should teams share tasks later? That changes the data model.
- Are password reset, password change and account deletion wanted? They matter for personal data.
- Should `python3.13` be documented as a prerequisite (for example through `pyenv` or `uv`), since the README install assumes it is on PATH?
