# ADR-003: Stateless JWT bearer auth with a read-only demo claim

- **Status:** accepted
- **Date:** 2026-12-16
- **Advisor review:** Approve with changes (2026-12-16)

## Context
Recorded during onboarding. `backend/auth.py` hashes passwords with bcrypt and issues HS256 JWTs (30 minutes by default, 15 minutes for demo tokens) signed with `SECRET_KEY`; the app refuses to start without it. The SPA keeps the token in `localStorage` and sends it as a bearer header (`frontend/src/services/api.ts`); a 401 clears it. Register and login are rate limited per route and client IP in process memory (`backend/rate_limit.py`). An optional public demo (`/auth/demo`, `DEMO_PUBLIC`) issues a token carrying a demo claim; `WritableUser` in `backend/deps.py` blocks writes for such tokens, and `demo.is_demo_user` also checks the account against the demo environment settings. Ownership is enforced by `get_owned_task`, which returns 404 for other users' tasks.

## Decision
Keep stateless bearer JWTs with server-side ownership checks and a token-level demo flag.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Bearer JWT in localStorage (current) | Simple across two domains (Vercel and Render), no CSRF handling, no session store | Token readable by any script on the page, no server-side revocation before expiry, no refresh token |
| HttpOnly cookie session | Not readable by scripts, revocable | Cross-site cookies and CSRF handling between two domains |
| Hosted auth provider | MFA, resets, revocation built in | External dependency and cost |

## Consequences
- Easy: horizontal scaling of the API without a session store; simple tests.
- Harder: logout and password change cannot revoke issued tokens; users re-login every 30 minutes. Script injection would expose the token, so a Content Security Policy matters more.
- The in-memory register and login limit resets on restart and is per worker.
- No password reset, password change or account deletion exists yet.

## Advisor notes
Approved with changes 2026-12-16. Corrections applied: demo tokens last 15 minutes; register is rate limited as well as login; the demo-account check reads the environment, only the token claim is environment-independent. Missing account lifecycle (reset, change, deletion) added to Consequences. Cheap to reverse later (cookie sessions) because auth is isolated in `auth.py` and `api.ts`.
