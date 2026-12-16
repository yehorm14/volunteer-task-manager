# Issue triage: Volunteer Task Manager

_Date: 2026-12-16. Ranked by the senior advisor (2026-12-16)._

## Existing open issues
Recommendation only. Nothing was closed, edited or commented on.

| # | Title | Verdict (keep / duplicate of # / stale / done) | Note |
|---|---|---|---|
| 59 | Render the first task page immediately and preserve accurate dashboard totals | keep | `frontend/src/services/api.ts:105-113` still loops over every page; the SPA does not use `/tasks/totals` yet |
| 62 | Combine task-status counts and filters into one accessible control | keep | `Dashboard.tsx` still has separate summary cards and filter buttons; depends on #59 |
| 64 | Charge AI quota after request validation | keep, extend | The charge in `backend/routers/ai.py` still runs before body validation. Advisor: fix together with the refund gaps (see "Suggested addition to #64" below) |
| 65 | Keep late task updates from overwriting newer status changes | keep | `frontend/src/context/TasksContext.tsx:94` still applies responses in arrival order |

## Ranked backlog
Three security items were shared privately with the owner and are ranked here without details. "Proposed" rows are new issues, not yet created.

| Rank | Title | Labels | Impact | Effort | Model | Duplicates checked |
|---|---|---|---|---|---|---|
| 1 | Private security item A | (private) | high | S-M | sonnet | n/a |
| 2 | Private security item B | (private) | medium-high | S | sonnet | n/a |
| 3 | Proposed: Fix task indexes for owner queries and long descriptions | dev-team, type:bug | high if verified | S | sonnet | yes, none |
| 4 | Proposed: Add pip and npm to Dependabot | dev-team, type:security | medium | S | haiku | yes, none (PR #66 was a one-off refresh) |
| 5 | Proposed: Warn when hosted without DATABASE_URL and check the database in the health check | dev-team, type:feature | medium | S | haiku | yes, none |
| 6 | Proposed: Add a Content Security Policy to the Vercel config | dev-team, type:security | medium | S | sonnet | yes, none |
| 7 | Proposed: Run the full backend test suite on Postgres in CI | dev-team, type:test | medium | M | sonnet | yes, none |
| 8 | #64 extended with the refund gaps | existing | medium | S-M | sonnet | merged, see below |
| 9 | #65 Keep late task updates from overwriting newer status changes | existing | medium | M | sonnet | n/a |
| 10 | Proposed: Make task cards keyboard accessible and confirm dashboard deletes | dev-team, type:bug | medium | S | sonnet | touches `TaskCard.tsx` like #65; different behaviour |
| 11a | Proposed: Add ruff to CI | dev-team, type:tech-debt | medium | S | sonnet | yes, none |
| 11b | Proposed: Add ESLint to CI | dev-team, type:tech-debt | medium | S-M | sonnet | yes, none |
| 12 | Private security items C (bundle) | (private) | low-medium | S | sonnet | n/a |
| 13 | Proposed: Cap OpenAI retries and tokens | dev-team, type:tech-debt | low | S | haiku | yes, none |
| 14 | Proposed: Show readable errors on Login and TaskDetail | dev-team, type:bug | low | S | haiku | yes, none |
| 15 | #59 Render the first task page immediately | existing | low-medium | M | sonnet | n/a |
| 16 | #62 One accessible status control | existing | low | M | sonnet | n/a |
| 17 | Proposed: Add frontend tests for Register, Landing and TaskDetail | dev-team, type:test | low | S-M | sonnet | yes, none |
| 18 | Proposed: CI timeouts, concurrency and Node pin | dev-team, type:tech-debt | low | S | haiku | yes, none |
| 19 | Proposed: Fix documentation drift in README, DEPLOY.md and vite config | dev-team, type:docs | low | S | haiku | yes, none |

**Dropped or merged on the advisor's advice**
- "Refund AI quota on model refusals and unexpected errors" is not a separate issue; it is merged into #64.
- "Set security headers on the API and Vercel" is narrowed to a CSP on Vercel; API headers on JSON add little, and HSTS may already be set by Vercel.
- From "Bound OpenAI calls": the `AI_MODEL` setting and the custom time budget are dropped as speculative.
- From "CI hygiene": the Playwright browser cache and single `tsc` run are dropped as micro-optimisations.
- "Add ruff and ESLint" is split into two issues.

### Issue bodies
Each proposed issue, ready to paste.

#### Fix task indexes for owner queries and long descriptions
**What and why**
Every task list, totals and single-task query filters on `tasks.owner_id` (lists and totals also on `status`), but nothing indexes them. Meanwhile unused b-tree indexes exist on `title` and `description`. The `description` index covers a column that accepts 5000 characters; Postgres limits b-tree entry size and SQLite does not, so a long, poorly compressible description (for example 5000 Cyrillic characters) is likely to fail with a 500 on Postgres only. The current test uses `"a" * 5000`, which compresses and would pass.

**Acceptance criteria**
- [ ] First, reproduce on Postgres 16: creating a task with a 5000-character non-Latin or random description. Record the result in the PR.
- [ ] New Alembic revision adds one composite index on `(owner_id, status)` and drops `ix_tasks_title` and `ix_tasks_description`, with a working downgrade.
- [ ] `backend/models.py` matches, so `python -m backend.migrate --check` passes.
- [ ] A test creates and updates a task with a 5000-character multibyte description, and it runs in the Postgres CI job.
- [ ] `docs/DEPLOY.md` revision table lists the new revision.

**Evidence**
`backend/models.py:32-37`, `backend/migrations/versions/0001_initial_schema.py:35`, `backend/schemas.py:7`, `backend/tests/test_tasks.py:183`; DIAGNOSIS.md Medium 1.

**Suggested model:** sonnet

#### Add pip and npm to Dependabot
**What and why**
`.github/dependabot.yml` only watches GitHub Actions, so Python and npm versions are refreshed by hand.

**Acceptance criteria**
- [ ] Dependabot entries for `pip` (directory `/backend`) and `npm` (directory `/frontend`), weekly, with minor and patch updates grouped to limit PR noise.
- [ ] Dependabot shows the new ecosystems after merge.

**Evidence**
`.github/dependabot.yml`; DIAGNOSIS.md Medium 2.

**Suggested model:** haiku

#### Warn when hosted without DATABASE_URL and check the database in the health check
**What and why**
The default `render.yaml` runs on SQLite on an ephemeral disk, which resets on every deploy, and the app says nothing about it. The health check `/` does not touch the database, so a broken database still reports healthy.

**Acceptance criteria**
- [ ] At startup, when `DATABASE_URL` is unset and the app is running on a host (for example `RENDER` is set), log a clear warning that data will be lost on redeploy.
- [ ] The health check runs a cheap `SELECT 1` and returns 503 when the database is unreachable.
- [ ] Tests cover both; `docs/DEPLOY.md` mentions the warning.

**Evidence**
`render.yaml:8`, `backend/main.py:50-52`, `backend/database.py`; DIAGNOSIS.md Low 8; ADR-002.

**Suggested model:** haiku

#### Add a Content Security Policy to the Vercel config
**What and why**
The SPA keeps its access token in `localStorage` (ADR-003) and no Content Security Policy is set, so a CSP is the main defence if a script injection bug ever appears.

**Acceptance criteria**
- [ ] `frontend/vercel.json` sets a CSP allowing only the app's own scripts and styles and `connect-src` for the API origin, plus `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff` and `Referrer-Policy`.
- [ ] Check with `curl -I` on a preview deployment whether HSTS is already present; add it only if missing.
- [ ] A preview deployment loads, signs in and calls the API without CSP violations in the console (e2e does not serve `vercel.json` headers, so this is checked on the preview).
- [ ] `docs/DEPLOY.md` explains how to update the CSP for a different API URL.

**Evidence**
`frontend/vercel.json`; DIAGNOSIS.md Medium 5.

**Suggested model:** sonnet

#### Run the full backend test suite on Postgres in CI
**What and why**
Production runs on Postgres but backend behaviour is tested only on SQLite; `backend/tests/conftest.py:65-72` hard-codes SQLite and the Postgres CI job runs `test_migrations.py` alone.

**Acceptance criteria**
- [ ] The test database URL can be set from the environment, defaulting to in-memory SQLite, with per-test isolation on Postgres.
- [ ] The Postgres CI job runs the whole `python -m pytest -q` suite against Postgres 16.
- [ ] SQLite-only tests are marked and explained.
- [ ] Local `python -m pytest -q` still needs no services.

**Evidence**
`.github/workflows/ci.yml:65`, `backend/tests/conftest.py:65-72`; ADR-002; DIAGNOSIS.md Medium 4.

**Suggested model:** sonnet

#### Suggested addition to #64 (not a new issue)
To add to #64 as extra acceptance criteria, with the owner's approval:
- [ ] Charge the quota inside the handler after request validation (the existing #64 goal).
- [ ] Refund on any non-success outcome: model refusal, empty or invalid parse, and unexpected exceptions (today `categorize` returns 500 without a refund).
- [ ] Tests cover each path with the fake AI client.

Evidence: `backend/routers/ai.py:44-48, 88-96`; DIAGNOSIS.md Low 1; ADR-005.

#### Make task cards keyboard accessible and confirm dashboard deletes
**What and why**
Task cards open on click of a `div`, so keyboard and screen reader users cannot open a task. Deleting from the dashboard has no confirmation, unlike the task detail page.

**Acceptance criteria**
- [ ] The card's open action is a real link or button reachable by Tab and activated by Enter.
- [ ] Nested action buttons still work and do not trigger navigation.
- [ ] Dashboard delete asks for confirmation in the same way as TaskDetail.
- [ ] An e2e test opens a task with the keyboard and passes the axe check.

**Evidence**
`frontend/src/components/tasks/TaskCard.tsx:33-40`, `frontend/src/pages/Dashboard.tsx:93`; DIAGNOSIS.md Medium 6. Touches the same file as #65.

**Suggested model:** sonnet

#### Add ruff to CI
**What and why**
The backend has no linter. Start with `ruff check` only, no bulk reformatting, to catch real bugs without a large diff.

**Acceptance criteria**
- [ ] `ruff` added to `backend/requirements-dev.txt` and configured in `ruff.toml` or `pyproject.toml` with a conservative rule set.
- [ ] `ruff check .` passes in CI; any exceptions are listed in config, not inline.
- [ ] `CLAUDE.md` and `docs/engineering.md` list the command.

**Evidence**
`backend/requirements-dev.txt`, `.github/workflows/ci.yml`; DIAGNOSIS.md Medium 3.

**Suggested model:** sonnet

#### Add ESLint to CI
**What and why**
The frontend has no linter; a stale `eslint-disable` comment shows the hooks rules were expected.

**Acceptance criteria**
- [ ] ESLint with `typescript-eslint` and `eslint-plugin-react-hooks`, an `npm run lint` script, run in CI.
- [ ] Existing code passes; the `eslint-disable` in `TasksContext.tsx:63` is valid under the new config or removed with a real fix.
- [ ] `CLAUDE.md` and `docs/engineering.md` list the command.

**Evidence**
`frontend/package.json`, `frontend/src/context/TasksContext.tsx:63`; DIAGNOSIS.md Medium 3.

**Suggested model:** sonnet

#### Cap OpenAI retries and tokens
**What and why**
OpenAI clients use the SDK's default retries and calls set no `max_tokens`, so one request can take several 10 to 15 s attempts, and the model name is hard-coded twice.

**Acceptance criteria**
- [ ] Clients are built with an explicit, small `max_retries`.
- [ ] Every call sets `max_tokens` sized to the expected output.
- [ ] The model name is one constant in `backend/ai_client.py`.
- [ ] Existing AI tests pass; one test checks the client settings.

**Evidence**
`backend/ai_client.py:26,31`, `backend/routers/ai.py:33-43, 73-112`; DIAGNOSIS.md Low 6.

**Suggested model:** haiku

#### Show readable errors on Login and TaskDetail
**What and why**
A 422 response on login can render the raw `detail` array, and TaskDetail shows "Task not found" for every error, including network failures.

**Acceptance criteria**
- [ ] Login shows a readable message for validation errors, using `frontend/src/utils/errors.ts`.
- [ ] TaskDetail shows "not found" only for 404 and a retryable message otherwise.
- [ ] Vitest tests cover both cases with msw.

**Evidence**
`frontend/src/pages/Login.tsx:35`, `frontend/src/pages/TaskDetail.tsx:38`; DIAGNOSIS.md Low 3.

**Suggested model:** haiku

#### Add frontend tests for Register, Landing and TaskDetail
**What and why**
Login, rate limiting, the signed-out redirect and TaskDetail delete failure are already tested. The remaining gaps are Register, Landing, TaskDetail load, edit and 404, and returning to the requested page after login.

**Acceptance criteria**
- [ ] Vitest tests for successful and failed registration.
- [ ] Landing renders and links to sign in and register (and the demo button when enabled).
- [ ] TaskDetail loads, edits and handles 404.
- [ ] After login, a user who requested a protected page lands on that page.
- [ ] Tests use the existing msw server and `renderApp` helper.

**Evidence**
`frontend/src/test/`; DIAGNOSIS.md Low 12.

**Suggested model:** sonnet

#### CI timeouts, concurrency and Node pin
**What and why**
CI jobs have no timeouts or concurrency group, and Vercel's Node version is not pinned to CI's Node 22.

**Acceptance criteria**
- [ ] Every job has `timeout-minutes`.
- [ ] The workflow has a `concurrency` group that cancels superseded runs on pull requests.
- [ ] Node 22 pinned for Vercel (`engines` in `frontend/package.json` or the project setting).

**Evidence**
`.github/workflows/ci.yml`, `frontend/package.json`; DIAGNOSIS.md Low 11.

**Suggested model:** haiku

#### Fix documentation drift in README, DEPLOY.md and vite config
**What and why**
The README says there are 124 backend tests (there are 159), the DEPLOY.md revision table lists only 0001 and 0002, and a comment in `vite.config.ts` still refers to Vite 5.

**Acceptance criteria**
- [ ] README test count removed, so it does not drift again.
- [ ] DEPLOY.md revision table lists 0001 to 0004.
- [ ] The vite config comment describes the current reason for the build targets.

**Evidence**
`README.md:116`, `docs/DEPLOY.md:43-44`, `frontend/vite.config.ts:7`; DIAGNOSIS.md Low 4.

**Suggested model:** haiku
