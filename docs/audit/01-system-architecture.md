# Architecture

| Part | What it is |
|---|---|
| Backend | Laravel 13.48, PHP 8.5, Sanctum 4.5 sign-in, Socialite for Google. 673 API routes plus the sysadmin panel |
| Frontend | pnpm workspace: player app, owner and staff portal (one codebase, two builds), admin app. Shared packages: `api`, `features`, `ui`, `mocks` |
| Database | MySQL 8.4 in the Docker setup, SQLite for local work and tests. 118 migrations |
| Hosting files | Docker Compose with app, nginx, MySQL and Redis; a separate frontend nginx image |
| Tests | 1,711 backend tests (Pest), 323 portal tests plus player and api suites (Vitest), 24 browser specs (Playwright, mock API) |

## How a request is checked

Sanctum sign-in, then account status, then role, then (for venue routes) tenant context, then the controller or policy checks the specific record.

There are two generations of API. The apps use the newer "compat" routes, which check the venue job (manager, front desk, scorer). An older set under `/owners`, `/staff`, `/players` and `/public` is still live and mostly unused by the apps. Both serious access findings (A-02, A-06) are in the older set.

## Largest files

`OpenPlaySessionController` (2,846 lines), `SessionForm.tsx` (2,186), `TournamentsPages.tsx` (2,032), `SessionPage.tsx` (1,769), `Contract.php` (1,684). They work, and splitting them carries more risk than value today; split only when a change needs it.

Earlier detail: [MASTER_ENHANCEMENT_PLAN](../MASTER_ENHANCEMENT_PLAN.md), [OFFLINE_FIRST_PLAN](../OFFLINE_FIRST_PLAN.md), [AUTH_AUDIT](../AUTH_AUDIT.md).
