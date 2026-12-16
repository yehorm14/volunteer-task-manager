# ADR-005: Optional OpenAI helpers behind a per-user daily quota

- **Status:** accepted
- **Date:** 2026-12-16
- **Advisor review:** Approve with changes (2026-12-16)

## Context
Recorded during onboarding. Two endpoints in `backend/routers/ai.py` call OpenAI (`gpt-4o-mini`) through `backend/ai_client.py`: categorise a task and extract a task from free text. They are disabled when `OPENAI_API_KEY` is unset. Each call first charges an atomic per-user, per-UTC-day counter in the `ai_usage` table (`backend/ai_quota.py`, migration 0003, `AI_DAILY_LIMIT`, default 20) and refunds it on known failures. Extracted output is validated through the same `TaskCreate` schema as manual input. The quota protects the owner's OpenAI bill on a public deployment.

## Decision
Keep AI features optional and server-side, with a database-backed daily quota charged before the call and refunded on failure.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Server-side calls with DB quota (current) | Key never reaches the browser, cost bounded per account, survives restarts | Extra table and refund paths to get right |
| In-memory rate limit only | Simpler | Resets on restart, per worker |
| No AI features | No cost or third-party data sharing | Loses the product's main convenience |

## Consequences
- Easy: turning AI off by leaving the key empty; predictable cost per account.
- Harder: every failure path must refund correctly (refusals and unexpected errors do not yet); the quota is charged before request validation (issue #64). OpenAI calls have no `max_tokens` and the model name is hard-coded.
- Task text is sent to OpenAI; the privacy note for users should say so.

## Status update 2026-12-16
The gaps listed under Consequences are fixed (PR #82): the quota is charged inside the handler after validation and refunded on any failure, refusals included; calls set `max_tokens` and the model name is a named constant in `backend/ai_client.py`. A site-wide daily cap, `AI_GLOBAL_DAILY_LIMIT` (default 300), was added on top of the per-account quota (PR #81). The decision itself is unchanged.

## Advisor notes
Approved with changes 2026-12-16. The quota is per account, so wording says "per account". Set a monthly budget limit on the OpenAI project as a backstop. Fix #64 and the refund gaps as one change: charge inside the handler after validation, refund on any non-success.
