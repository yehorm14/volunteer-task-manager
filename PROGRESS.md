# Progress

## Current state
- **As of:** 2026-12-28
- **Branch status:** `main` = last owner-approved release; `dev` = integration (created by `/dev-team:start-lead` if missing).
- **Health:** all green (159 backend, 29 unit, 2 e2e tests); main gaps are linting, dependency automation and Postgres test coverage (see `docs/onboarding/DIAGNOSIS.md`)
- **Next up:** private security items A and B, then the task index fix and Dependabot (ranked list in `docs/onboarding/issue-triage.md`)

## Session log (newest first)

### 2026-12-28: dev-team 1.4.0
- **Done:** moved from dev-team 0.3 to 1.4.0. New map, feature guide and runtime diagrams, which `devteam check` compares with the code.
- **Next session:** rules for which part may import which (import-linter, dependency-cruiser) are not set up yet.

### 2026-12-28: New front end
- **Done:** every screen rebuilt as a conventional to-do app with a list, a board, search and Undo. The design is written down in `docs/design.md`.
- **In progress:** pull request #126 into `dev`, waiting for the owner's review.
- **Blocked:** none.
- **Decisions:** [ADR-006](docs/decisions/ADR-006-plain-css-and-dnd-kit.md) (proposed).
- **Next session:** due dates, if the owner wants them (needs a database migration).

### 2026-12-16: Onboarding
- **Done:** documentation created (`CLAUDE.md`, `docs/architecture.md`, `docs/engineering.md`, ADRs); baseline run; diagnosis written; 4 open issues triaged (all keep, #64 to be extended); 13 new issues proposed and ranked by the senior advisor.
- **In progress:** none.
- **Blocked:** none.
- **Decisions:** [ADR-001](docs/decisions/ADR-001-fastapi-sqlalchemy-alembic.md), [ADR-002](docs/decisions/ADR-002-sqlite-default-postgres-production.md), [ADR-003](docs/decisions/ADR-003-stateless-jwt-auth-read-only-demo.md), [ADR-004](docs/decisions/ADR-004-split-hosting-render-vercel.md), [ADR-005](docs/decisions/ADR-005-optional-openai-with-daily-quota.md)
- **Next session:** run `/dev-team:start-lead`, pick the top ranked items from `docs/onboarding/issue-triage.md`.
