# ADR-004: API on Render, SPA on Vercel

- **Status:** accepted
- **Date:** 2026-12-16
- **Advisor review:** Approve (2026-12-16)

## Context
Recorded during onboarding. `render.yaml` defines one free-plan Python web service (`uvicorn backend.main:app`, health check `/`, generated `SECRET_KEY`, optional `OPENAI_API_KEY`). `frontend/vercel.json` serves the built SPA with a history fallback. The SPA reaches the API through `VITE_API_URL` set at build time, and the API allows the SPA origin through `CORS_ORIGINS`. `docs/DEPLOY.md` is the runbook. The Render health check `/` does not touch the database. Today the API runs as one process on one instance. Both platforms have free tiers and deploy from GitHub.

## Decision
Keep the split: a static SPA on Vercel and the API on Render, linked by `VITE_API_URL` and `CORS_ORIGINS`.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Render API + Vercel SPA (current) | Free tiers, CDN for the SPA, deploy on push | Two platforms to configure, CORS and cross-origin auth, cold starts on Render free plan |
| Single container serving API and SPA | One origin, no CORS | Lose the CDN, one more build step |
| Serverless API on Vercel | One platform | SQLite does not work, needs a hosted database |

## Consequences
- Easy: independent deploys of frontend and backend.
- Harder: two configs to keep in step; no security headers are set on either side yet; the Node version for Vercel is not pinned.
- Free-plan Render needs Postgres through `DATABASE_URL` to keep data.

## Advisor notes
Approved 2026-12-16. Proxy-related settings in `render.yaml` rest on assumptions about the platform that should be confirmed per `docs/DEPLOY.md`. With one process on one instance, the startup-migration race is theoretical until the plan changes.
