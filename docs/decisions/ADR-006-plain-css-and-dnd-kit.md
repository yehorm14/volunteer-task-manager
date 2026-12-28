# ADR-006: One plain stylesheet instead of Tailwind, and dnd-kit for the board

- **Status:** proposed
- **Date:** 2026-12-28
- **Advisor review:** not reviewed yet

## Context
The front end was redesigned as a conventional to-do app (see [docs/design.md](../design.md)). Every page and component was replaced, so nothing still used the Tailwind classes. The new board needs drag and drop that works with a mouse and with touch.

## Decision
Style the app with one stylesheet, `frontend/src/index.css`, with the colours as CSS variables. Remove Tailwind, PostCSS and Autoprefixer. Add `@dnd-kit/core` as a runtime dependency for dragging cards.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Plain CSS with variables | Three fewer build dependencies, colours named once, markup stays readable | Class names are ours to keep tidy |
| Keep Tailwind | Already set up | The pinned major version is behind, and the design would have to be rewritten as utility classes |
| Native HTML drag and drop | No dependency | Does not work with touch |

## Consequences
The Tailwind major-version exception in `.github/dependabot.yml` is no longer needed. Every drag also has a menu item, so the app keeps working if the library is ever removed.

## Advisor notes
None yet.
