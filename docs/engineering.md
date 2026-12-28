# Engineering policy

## Branches
- `main`: releases only. Changed only by the owner merging a pull request.
- `dev`: integration. `devteam merge` lands a task here through a pull request, after it passed together with the newest `dev`.
- `task/<issue>-<slug>`: one branch per task, created from `dev`, one implementer each.

## Definition of done
A task is done when all of these hold:
1. Every acceptance criterion is met and has a test that proves it.
2. The full test suite passes on the task branch and again on `dev` after the merge.
3. A verifier that did not build it ran the app and recorded a pass. High-risk work also has a second review and the owner's approval.
4. Docs are updated where behaviour, commands or architecture changed (`README.md`, `docs/DEPLOY.md`, `docs/architecture.md`).
5. The linked issue is updated (checklist ticked or comment with the evidence).

## Testing (staged)
- During work: run only the tests for the area being changed: `python -m pytest -q backend/tests/test_tasks.py` or `cd frontend && npx vitest run src/test/dashboard.test.tsx`.
- Before review: run the full suite once: `ruff check . && python -m pytest -q` and `cd frontend && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e`.
- Lint: `ruff check .` (config in `ruff.toml`) and `cd frontend && npm run lint` (config in `frontend/eslint.config.js`, zero warnings allowed). CI runs both, and each job has a timeout.
- A fix to a failing stage reruns that stage, not everything.
- New behaviour gets a test; a bug fix gets a regression test that failed before the fix.
- Backend tests use an in-memory SQLite database per test, fake clocks, and never read `.env`. Keep it that way. CI also runs the whole suite on Postgres 16 (`TEST_DATABASE_URL`); a test that only works on SQLite gets `@pytest.mark.sqlite_only(reason=...)`.
- Frontend unit tests mock the API with msw (`frontend/src/test/server.ts`); e2e tests mock it with Playwright routes and run an axe check.

## Code standards
Conventions found in the repo (formatting is not enforced, so follow the surrounding code):
- **Python:** 4-space indent, double quotes, type hints on public functions, module docstrings explaining why. Routers live in `backend/routers/<area>.py` with an `APIRouter(prefix=...)`. Request and response shapes are Pydantic models in `backend/schemas.py`; ORM models in `backend/models.py`.
- **Auth in routes:** reads use the current-user dependency; writes use `WritableUser` so demo accounts stay read-only; single-task lookups use `get_owned_task` so other users' tasks return 404, never 403.
- **Status contract:** statuses are defined only in `backend/task_status.py`. The frontend copy in `frontend/src/types/index.ts` is checked by `backend/tests/test_status_contract.py`.
- **Schema changes:** add a new Alembic revision in `backend/migrations/versions/` named `NNNN_short_name.py`. Never edit an existing revision. Run `python -m backend.migrate --check` and `backend/tests/test_migrations.py`.
- **Config:** read from environment variables with validated defaults; document each new variable in `docs/DEPLOY.md` and the example env files.
- **TypeScript and React:** strict TypeScript, function components, two-space indent, single quotes, no semicolons. Pages in `src/pages/`, shared UI in `src/components/ui/`, API calls only through `src/services/api.ts`, shared state through `src/context/` plus the hooks in `src/hooks/`. Styling in `src/index.css` with its colour variables, following [design.md](design.md).
- **Accessibility:** interactive elements are real buttons or links, dialogs trap focus, and new flows get an axe check in e2e.
- **Commits:** short imperative subject lines; PRs squash-merge into `main`.

## Security
- No secrets in the repo. Use environment variables and keep the example env files current.
- Validate all external input. Parameterised queries only (SQLAlchemy ORM or bound `text()` parameters).
- Auth and permission checks on every protected route.
- New dependencies need a reason in the PR and, if runtime, an ADR.
- This repository is public: exploitable security findings never go into issues, PRs or committed files. Share them with the owner privately.

## Review
- The reviewer checks correctness, security, tests, conventions and docs, in that order.
- Two rejections of the same task escalate it (stronger model or split), per the lead playbook.

## Decisions
Architecture decisions are recorded as ADRs in `docs/decisions/` and reviewed by the senior advisor.
