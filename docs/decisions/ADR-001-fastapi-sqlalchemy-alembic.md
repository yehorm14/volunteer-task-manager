# ADR-001: FastAPI with SQLAlchemy and Alembic for the API

- **Status:** accepted
- **Date:** 2026-12-16
- **Advisor review:** Approve (2026-12-16)

## Context
Recorded during onboarding. The API is a FastAPI app (`backend/main.py`) with routers per area, Pydantic v2 schemas, SQLAlchemy 2 ORM models and Alembic revisions (`backend/migrations/versions/0001` to `0004`). Migrations were added later than the tables: `backend/migrate.py` adopts a pre-migration database as revision 0001 without touching data. The lifespan hook runs migrations at startup unless `AUTO_MIGRATE=0`. FastAPI was probably chosen for typed request validation, automatic OpenAPI docs and a small surface for a single-developer project.

## Decision
Keep FastAPI + SQLAlchemy + Alembic. Every schema change is a new Alembic revision checked by `test_migrations.py` on SQLite and Postgres.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| FastAPI + SQLAlchemy + Alembic (current) | Typed validation, OpenAPI for free, mature migrations, works on SQLite and Postgres | Sync ORM sessions inside an async framework; migrations at startup race on multiple workers |
| Django + DRF | Batteries included (admin, auth, migrations) | Heavier, rewrite needed |
| Flask + SQLAlchemy | Simple | Manual validation and docs |

## Consequences
- Easy: adding routes and schemas, generating API docs, testing with `TestClient`.
- Harder: running more than one worker safely while migrations run at startup (no lock). Follow-up: move migrations to a release step or add a lock before scaling out.
- Revision files should not depend on live app code or settings: 0002 imports `backend.task_status`, and 0004 reads environment variables at migration time.

## Advisor notes
Approved 2026-12-16. The main test suite builds its schema with `create_all` (`backend/tests/conftest.py:72`), not migrations, so the model and migration parity test in `test_migrations.py` is load-bearing and must stay. The email normalisation in 0004 is irreversible, so future revisions keep the backup step in `docs/DEPLOY.md`.
