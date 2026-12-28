# Architecture decision records

| ADR | Title | Status | Date |
|---|---|---|---|
| [ADR-001](ADR-001-fastapi-sqlalchemy-alembic.md) | FastAPI with SQLAlchemy and Alembic for the API | accepted | 2026-12-16 |
| [ADR-002](ADR-002-sqlite-default-postgres-production.md) | SQLite by default, Postgres through DATABASE_URL | accepted | 2026-12-16 |
| [ADR-003](ADR-003-stateless-jwt-auth-read-only-demo.md) | Stateless JWT bearer auth with a read-only demo claim | accepted | 2026-12-16 |
| [ADR-004](ADR-004-split-hosting-render-vercel.md) | API on Render, SPA on Vercel | accepted | 2026-12-16 |
| [ADR-005](ADR-005-optional-openai-with-daily-quota.md) | Optional OpenAI helpers behind a per-user daily quota | accepted | 2026-12-16 |
| [ADR-006](ADR-006-plain-css-and-dnd-kit.md) | One plain stylesheet instead of Tailwind, and dnd-kit for the board | proposed | 2026-12-28 |

Status is one of: proposed, accepted, superseded by ADR-NNN, rejected.
New ADRs use `ADR-template.md`. Number them in order: `ADR-001-short-title.md`.
