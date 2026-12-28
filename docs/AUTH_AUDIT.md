# CourtFlex sign-up and sign-in audit

Date: 24 December 2026. Covers the frontend (`CourtFlex`) and the backend (`pickleball-booking-app`).

## 1. How sign-in works today

- **One mechanism for the apps:** Laravel Sanctum's cookie session (stateful SPA). The browser never stores a token. `packages/api/src/client.ts` fetches `/sanctum/csrf-cookie` before the first change, sends `X-XSRF-TOKEN`, and retries a 419 once.
- **Routes the apps use** (`routes/api/v1/compat.php`): `POST /auth/login`, `/auth/logout`, `/me`, player sign-up `POST /auth/register/start → /verify → /complete`, owner sign-up `/owner-signup/code → /verify → /owner-signup`, organizer sign-up `/organizer-signup/code → /verify → /organizer-signup`, and `/auth/forgot-password` / `/auth/reset-password`.
- **Older per-role token routes** (`/players/auth/*`, `/owners/auth/*`, `/staff/auth/*` and so on) still exist. The apps don't call them. They were left as they are, not merged into the cookie routes, so this work adds no second auth path.
- **Pages:** `/login` is the one sign-in page for players, organizers, owners, staff and Admins; each lands on their own dashboard. `/admin/login` forwards Admins to it with a return link to the Admin portal. Sign-up is `/join` (with `/join/owner`, `/join/organizer` and `/register`). System Admins sign in only at the backend panel, `/sysadmin/login`, which was decided earlier and confirmed again for this work.
- **Production path:** browser → Cloudflare → Cloudflare tunnel (172.16.0.2) → frontend nginx (172.16.0.1:9100) → backend nginx (172.16.0.1:9000) → PHP-FPM. The API is on the same origin as the app, so cookies are first-party.
- **Production settings** (checked in `.env.docker` without reading values out):
  - `APP_ENV=production` and `APP_DEBUG` off.
  - HTTPS URLs for both app and API.
  - `SESSION_DOMAIN` with a leading dot that covers the app's host.
  - Secure, encrypted, `SameSite=Lax` session cookies.
  - The app's host is in `SANCTUM_STATEFUL_DOMAINS`, and there are no localhost entries.
  - Redis for sessions, cache, queues and rate limits.
  - `TRUSTED_PROXIES` set to private ranges, matching the tunnel and both nginx hops. Laravel reads the client from the right of `X-Forwarded-For` and stops at the first untrusted address, so a spoofed header can't change the IP used for rate limits.
- **CSRF:** sign-in, sign-up and password-reset endpoints are deliberately exempt (they create no session to hijack, and in-app browsers such as Messenger often drop the cookie). Every signed-in change still needs the token.
- **Caching:** every `/api/*` and `/sanctum/csrf-cookie` response is sent with `no-store, private` (`EnsureFreshApiSessionResponses`). The service worker never answers `/api` or `/sanctum` from its cache, and never uses them as a navigation fallback.

## 2. Issues found

Statuses: **Confirmed** = reproduced on the production build (`$S/e2e/run27.sh`); **Risk** = found in code or configuration but not seen failing.

| # | Issue | Status | Roles | Where |
|---|---|---|---|---|
| A1 | An account whose stored gender isn't exactly `male`/`female` (for example `Male`) cannot sign in. The server signs the person in, but the app rejects the account data and shows "CourtFlex got a response it didn't expect". It happens again on every reload. | Confirmed | Any | `MePayload::for` sends `gender` unchanged; `meSchema` allows only `male`/`female`. Same exposure for `staff_role`, `auth_provider` and permission names. |
| A2 | A lost response after "Create account" (slow mobile data, app sent to background) can't be recovered. Trying again says "This registration has expired. Start again." although the account exists, so people think sign-up failed and start over or give up. | Confirmed | Player | `completeRegistration` forgets the pending sign-up on success. |
| A3 | The same for venue sign-up: a retry after success returns three errors ("venue name taken", "email already has an account", "confirm your email"). Two taps at once: one succeeds, the other fails. | Confirmed | Owner | `OwnerSignupController::store` |
| A4 | The same pattern for organizer sign-up (code marked used, then the email exists). | Code review | Organizer | `OrganizerSignupController::store` |
| A5 | Requests have no timeout. When the network stalls, the Sign in or Create button spins forever with no message. | Confirmed (40 s, still loading) | Everyone | `packages/api/src/client.ts` |
| A6 | Sign-in normalizes the email for its own checks but passes the email as typed to `Auth::attempt`. Production MySQL compares case-insensitively, so it works there. SQLite, or a case-sensitive collation, rejects `Ben@…` (seen on the test copy). | Confirmed on SQLite; works on MySQL | Everyone | `AuthController::login` |
| A7 | "Too many tries" doesn't say how long to wait, although the server sends `Retry-After`. | Confirmed | Everyone | `client.ts` |
| A8 | Verification codes and reset links are sent after the response. A failed send is only logged, so the person waits for an email that never comes. The earlier DNS check found SPF missing Mailtrap's servers (Mailtrap DKIM keys exist, DMARC is `p=none`). That makes spam-folder delivery likely, and sign-up needs that email. | Risk (production mail can't be tested from here) | Player, owner, organizer | `EmailSettingsService::trySend`, DNS |
| A9 | Redis uses `volatile-lru` with 512 MB. Sessions, pending sign-ups and rate-limit counters all expire, so under memory pressure they're evicted first: random sign-outs and "registration expired". | Risk (needs `redis-cli info memory` on the server) | Everyone | `docker/redis/redis.conf` |
| A10 | The brief's URLs `/roles/register` and `/courtflex/admin/login` don't exist (not-found page). | Confirmed | Visitors | `apps/player/src/app/App.tsx` |
| A12 | Account emails (welcome and others) were queued from inside the sign-up transaction, and queues don't wait for commits. A worker could run before the account was saved and fail, or email someone whose sign-up was rolled back. | Code review | Player, owner | `AccountEmailObserver` |
| A13 | Nothing gave requests an id, so a failure someone reports can't be found in the logs. Error records already had a `request_id` column, but it was only filled when a client sent the header. | Code review | Support | `bootstrap/app.php` |
| A11 | Pressing Enter twice on the sign-in form while a request is in flight sends two sign-in requests. | Code review | Everyone | `LoginPage.tsx` |

Checked and found working: sign-in for player, organizer, owner, staff and Admin, with each landing on its own dashboard; the System Admin block; suspended, pending-organizer and Google-only accounts get clear messages; wrong password and unknown email get the same message (no account enumeration); forgot-password gives the same answer whether or not the email exists, and its links expire in 30 minutes and work once; the offline sign-in page disables the button and says the person is offline; only a real 401 sends someone to sign-in (a server error shows a retry screen, and network loss uses the offline copy of the account); public sign-up can only create players, owners (through the venue form) and organizers (pending approval), never staff, Admin or System Admin; session regenerated at sign-in, invalidated at sign-out; rate limits per email and IP on every public auth endpoint.

## 3. Root causes and fixes

- **A1:** two layers trusted each other's data too strictly. *Fix:* the backend sends a normalized gender and a known staff role. The frontend accepts unknown values for fields that don't decide access (unknown gender becomes "not set", unknown permissions are dropped), so one odd value can never lock someone out.
- **A2–A4:** the last step of sign-up wasn't idempotent. *Fix:*
  - **Player:** a lock per sign-up token, and a short-lived record of the result. A retry gets the same "Account created" answer.
  - **Owner and organizer:** the code row is locked inside the transaction and checked again there. A retry after success is told the account is already set up, with a sign-in link, instead of a list of errors.
  - **All three:** the database unique index on email stays the final guard.
- **A5:** *Fix:* a timeout on every request: 30 s, or 5 minutes for uploads. A timeout is reported as a connection problem, so an existing session keeps its offline copy and nobody is signed out.
- **A6:** *Fix:* `Auth::attempt` uses the normalized email.
- **A7:** *Fix:* the message reads `Retry-After`: "Too many attempts. Wait 45 seconds, then try again."
- **A8:** configuration, not code. Add Mailtrap's include to SPF (see the earlier release report). The new integrity report also counts accounts that never verified their email.
- **A9:** configuration. Check memory on the server, then either raise `REDIS_MAXMEMORY` or switch the policy to `noeviction` for the session database.
- **A10:** redirects to `/join` and `/admin/login`.
- **A11:** the form ignores a second submit while one is in flight.

Data integrity: nothing is changed automatically. A read-only `php artisan auth:integrity-report` lists accounts that could hit these problems, for review before any correction.

## 4. Results

### Status of each issue

| # | Status | What changed |
|---|---|---|
| A1 | **Fixed and verified** | Backend sends a normalized gender, a known staff role and a known sign-in method. The app's account schema accepts unknown values for fields that grant nothing, and drops unknown roles, permissions and memberships. Browser: an account stored as `Male` now signs in and lands on Home. |
| A2 | **Fixed and verified** | Player sign-up's last step has a lock per token and remembers its answer for 30 minutes. Two taps both get "Account created"; a retry after a lost answer gets the same; one account exists. A duplicate-email collision answers "already uses this email" instead of a server error. Account creation, the verified flag and the legal acceptance are saved in one transaction. |
| A3 | **Fixed and verified** | The venue code row is locked inside the transaction and checked again. A retry or second tap gets 409 "Your venue is already set up. Sign in to continue." with a Sign in link, and the saved draft is cleared. One account, one venue, one trial. |
| A4 | **Confirmed and fixed** | A duplicate-email collision now answers "You already applied with this email. We are reviewing it." A retry already got that answer. |
| A5 | **Fixed and verified** | 30 s timeout on every request, 5 minutes for uploads, backups and restores, 2 minutes for offline sync, 15 s for the CSRF cookie. Browser: after a stalled sign-in, the button stops and the page says "CourtFlex is taking too long to answer…". It counts as a connection problem, so nobody is signed out. |
| A6 | **Fixed and verified** | `Auth::attempt` uses the trimmed, lower-case email; the frontend trims it too. `Ben@Example.TEST` signs in on SQLite and on MySQL. |
| A7 | **Fixed and verified** (unit test) | "Too many attempts. Wait 45 seconds, then try again." from `Retry-After`. |
| A8 | **Requires production verification** | Configuration: add Mailtrap to SPF. The integrity report counts accounts unverified after a day. |
| A9 | **Requires further investigation** | Needs `redis-cli info memory` and `info stats` (`evicted_keys`) on the server. |
| A10 | **Fixed and verified** | `/roles/register` → `/join`, `/courtflex/admin/login` → the Admin sign-in. |
| A11 | **Fixed** | A second submit while one is in flight is ignored. |
| A12 | **Fixed** | `AccountEmailObserver` runs after the transaction commits. All email tests pass. |
| A13 | **Fixed and verified** | `AssignRequestId` gives each request an id: in the log context, the error records and the `X-Request-Id` header. A safe id from the proxy is kept; anything else is replaced, so it can't inject log lines. |

### Changed backend files (`pickleball-booking-app`)
- `app/Http/Controllers/Api/V1/Compat/AuthController.php`: sign-in with the normalized email.
- `app/Support/Compat/MePayload.php`: normalized gender, staff role and sign-in method.
- `app/Http/Controllers/Api/V1/Compat/PlayerAuthController.php`: retry-safe last step, one transaction.
- `app/Http/Controllers/Api/V1/Compat/OwnerSignupController.php`: locked code, "already set up" answer.
- `app/Http/Controllers/Api/V1/Compat/OrganizerSignupController.php`: duplicate collision answered.
- `app/Observers/AccountEmailObserver.php`: after commit.
- `app/Http/Middleware/AssignRequestId.php` (new), registered in `bootstrap/app.php`.
- `app/Console/Commands/AuthIntegrityReportCommand.php` (new).
- `tests/Feature/AuthHardeningTest.php` (new, 7 tests).

### Changed frontend files (`CourtFlex`)
- `packages/api/src/client.ts`: timeouts, wait time on 429, a single CSRF fetch with a timeout.
- `packages/api/src/schemas.ts`: tolerant account schema.
- `packages/api/src/database-backups.ts`, `packages/api/src/offline/sync-engine.ts`: longer waits.
- `apps/player/src/pages/LoginPage.tsx`: trimmed email, one submit at a time.
- `apps/player/src/pages/OwnerSignupPage.tsx`: "already set up" with a Sign in link.
- `apps/player/src/app/App.tsx`: the two redirect URLs.
- `packages/api/src/auth-resilience.test.ts` (new, 4 tests).

### Database
No migration. Nothing in any database is changed by this work. `php artisan auth:integrity-report` (add `--json` for machines) is read-only and shows account ids, never emails or hashes. It counts:
- emails with capitals or spaces, and duplicate emails when case is ignored;
- unknown genders, statuses and staff roles;
- passwords not stored as bcrypt or Argon2;
- active accounts with no profile;
- owners whose venue has no plan;
- accounts unverified for more than a day;
- organizer applications waiting.

Each row says what a correction would be, for approval before anything is changed. On the local database every count is 0.

### Tests that ran
- **Backend, SQLite:** 1,310 of 1,311 passed, 1 skipped (the existing skip).
- **Backend, MySQL 8.4:** the 13 sign-in, sign-up, email and security test files, 90 tests, all passed, 1 skipped.
- **Frontend:** typecheck and lint pass (0 errors, the 6 existing warnings); 319 unit tests pass; all four production builds succeed.
- **Browser, production builds** behind a same-origin proxy (`run27.sh`): every check above passed.
  - Player, organizer, owner, staff and Admin each sign in and land on their own dashboard.
  - Wrong password and unknown email give the same message.
  - Offline, the sign-in page explains and disables the button.

### Not tested here
- Real phones (Android Chrome, iOS Safari, installed PWAs), HTTPS through Cloudflare, and the production mail servers can't be reached from this machine.
- The flows above ran in desktop Chrome. The earlier PWA update test showed sign-in and offline data survive an update.
- Run the checklist below on the live site after deploying.

## 5. Deploying

1. Back up the database (the deploy itself changes no data).
2. Deploy the backend, then the frontend. The new backend is compatible with the old frontend:
   - the old frontend reads `already_created` as a plain error message;
   - the extra `X-Request-Id` header is ignored.
3. Fix SPF: add Mailtrap's include to the domain's SPF record.
4. On the server, run `php artisan auth:integrity-report` and review any counts above 0 before correcting them.
5. On the server, check `redis-cli info stats | grep evicted_keys`. If it's above 0, raise `REDIS_MAXMEMORY` or give sessions their own Redis database with `noeviction`.
6. Smoke test:
   - A new player signs up on a phone with the emailed code.
   - An owner signs up a venue.
   - An organizer applies.
   - Each role signs in.
   - Turn on airplane mode while signed in: the app stays signed in. Turn it off: changes sync.

**Rollback:** redeploy the previous images. No migration to reverse, and no account, role, subscription or offline record is touched. A frontend rolled back alone still works with the new backend.

## 6. Known limits

- System Admins still sign in only at `/sysadmin/login` (your decision); the brief's Admin URL forwards Admins to the shared sign-in.
- A password reset revokes API tokens but not other browsers' sessions. That is the existing policy; ending other sessions would need Laravel's `AuthenticateSession` middleware and is a separate decision.
- Monitoring: sign-in success, failure, suspended and blocked events are already in the audit log (`auth.success`, `auth.failed` and others). Every request now has an id. There is no dashboard of sign-in rates yet.
- The older per-role token routes (`/players/auth/*` and so on) aren't used by the apps and weren't changed.

## 7. Readiness

The code-level causes found are fixed and tested on SQLite and MySQL, on production builds. Two production-only causes are still open: verification emails going to spam (SPF) and Redis eviction. Both are configuration, and both need the server to confirm. Sign-up and sign-in can be called production-ready once the SPF record is fixed and the smoke test above passes on the live site.
