# ADR-002: SQLite by default, Postgres through DATABASE_URL

- **Status:** accepted
- **Date:** 2026-12-16
- **Advisor review:** Approve with changes (2026-12-16)

## Context
Recorded during onboarding. `backend/database.py` uses SQLite when `DATABASE_URL` is unset and accepts a Postgres URL (including the `postgres://` form) otherwise. Tests use in-memory SQLite. CI has a Postgres 16 job, but it runs only the migration CLI and `test_migrations.py`. On Render's free plan SQLite sits on an ephemeral disk and resets on each deploy (`render.yaml`, `docs/DEPLOY.md`). The choice keeps local setup to zero services.

## Decision
SQLite stays the zero-config default for local work and tests; Postgres is the supported production database.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| SQLite default, Postgres in production (current) | No services to run locally, fast tests | Behaviour differences (case handling, constraints, expression indexes) only partly tested on Postgres |
| Postgres everywhere (Docker or testcontainers) | One dialect, real production parity | Slower tests, needs Docker locally |
| SQLite only | Simplest | Data loss on Render free plan, no concurrent writers |

## Consequences
- Easy: clone and run in a minute; fast test suite.
- Harder: dialect-specific bugs can reach production. Follow-up: run the full backend suite against Postgres in CI.
- Production without `DATABASE_URL` silently loses data on redeploy; the docs warn about it, but the app does not. Follow-up: warn at startup when hosted without `DATABASE_URL`, and make the health check touch the database.
- `ix_tasks_description` is a plain b-tree on a 5000-character column. Postgres limits the size of a b-tree entry while SQLite does not, so long, poorly compressible descriptions may fail on Postgres only. Follow-up: drop the unused `title` and `description` indexes.

## Advisor notes
Approved with changes 2026-12-16. Add the description index consequence (done above). The shipped `render.yaml` defaults to SQLite on an ephemeral disk, so the app should at least warn at startup when it runs on a host without `DATABASE_URL`.
