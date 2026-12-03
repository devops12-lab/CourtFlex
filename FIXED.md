# FIXED — integrating the real Laravel backend

Record of the gaps found while connecting the CourtFlex frontend to the Laravel API in
`backend/`, what was changed for each, and how each fix was verified.

Repo: `CourtFlex` (pnpm monorepo) · API: Laravel 13.40 · Database: SQLite (seeded)

---

## 1. Gaps and their status

| # | Gap | Status | Fixed in |
|---|---|---|---|
| 1 | Nothing could run the backend: XAMPP ships PHP 8.2.12, the lock requires `^8.5` (phpunit 13.4.5 needs ≥ 8.4.1) | **Fixed** | local PHP 8.5.12 in `.php85/` |
| 2 | No Composer, no `vendor/`, no `.env`, no database | **Fixed** | `composer install`, `.env`, `key:generate`, `migrate --seed` |
| 3 | Auth model mismatch: backend issued **bearer tokens**, frontend is built for **Sanctum cookie sessions** and never stores a token | **Fixed** | `bootstrap/app.php`, compat auth controller |
| 4 | Frontend login/me paths (`/api/v1/auth/login`, `/api/v1/me`) did not exist on the backend | **Fixed** | `routes/api/v1/compat.php` |
| 5 | Money emitted as **floats** (`600`), the SPA contract requires **decimal strings** (`"600.00"`); every Zod check would fail with a `contract` error | **Fixed** | 6 API resources |
| 6 | `GET /api/v1/public/open-play` returned **500** (`MissingAttributeException: skill_level`) | **Fixed** | `OpenPlaySessionResource` |
| 7 | Browser could not reach the API from ports 5173/5174/5175 | **Fixed** | Vite proxies + backend CORS/stateful domains |
| 8 | Every POST would have been rejected **419** (no CSRF cookie bootstrap) | **Fixed** | `packages/api/src/client.ts` |
| 9 | Route paths: frontend uses `/api/v1/{resource}`, backend uses `/api/v1/{role}/…` — **0 exact matches** of 165 frontend calls (161 real + 4 mock-only) vs 126 backend routes | **All 161 paths now match**, covering auth, player accounts, profiles, location and home, discovery and the club directory, player bookings, guest booking, owner sign-up with player clubs/search, the Super Admin review, billing and platform desks, tournaments and rankings, matches and live scoring, the venue portal, all of open play including membership, plans, the live queue and organizer money, and notifications — see §8 | compatibility layer |

---

## 2. Runtime

| Item | Value |
|---|---|
| XAMPP PHP | 8.2.12 (**too old**; kept untouched at `D:\xampp`) |
| PHP used for the API | **8.5.12** (CLI, ZTS VS2022), unpacked to `.php85/` and gitignored |
| Extensions enabled | curl, mbstring, openssl, pdo_sqlite, sqlite3, fileinfo, zip, intl, gd |
| Composer | `backend/composer.phar` (137 packages installed) |
| Laravel | 13.40.0 |
| Database | SQLite → `backend/database/database.sqlite`, **73 tables** |
| Seeders | `RolesAndPermissionsSeeder`, `PlatformAdminSeeder`, `DemoDataSeeder` |
| Server | `php artisan serve` on `http://127.0.0.1:8000` |
| Demo logins | `player@courtflex.test`, `owner@courtflex.test`, `staff@courtflex.test`, `organizer@courtflex.test` — password `Password123!` |

Commands to reproduce the runtime:

```bash
cd backend
../.php85/php.exe composer.phar install --no-interaction --no-scripts --prefer-dist
cp .env.example .env
../.php85/php.exe artisan key:generate
touch database/database.sqlite
../.php85/php.exe artisan migrate --force --seed
../.php85/php.exe artisan serve --host=127.0.0.1 --port=8000
```

---

## 3. Frontend changes

| File | Change |
|---|---|
| `apps/player/vite.config.ts` | Proxy `/api` and `/sanctum` → `http://127.0.0.1:8000`, so the browser keeps one origin and Sanctum cookies work without CORS |
| `apps/portal/vite.config.ts` | Same proxy added to the owner portal dev server |
| `apps/admin/vite.config.ts` | Same proxy added to the Super Admin dev server |
| `packages/api/src/client.ts` | New `sanctum` option on `configureApi`; before the first non-GET it fetches `/sanctum/csrf-cookie` (single shared in-flight request, retried after failure) and keeps echoing `XSRF-TOKEN` as `X-XSRF-TOKEN` |
| `apps/player/src/main.tsx` | Passes `sanctum: !useMocks` |
| `apps/portal/src/main.tsx` | Passes `sanctum: !useMocks` |
| `apps/admin/src/main.tsx` | Passes `sanctum: !useMocks` |
| `apps/{player,portal,admin}/.env.example` | New: documents `VITE_USE_MOCKS` / `VITE_API_URL` (Vite reads env from each app folder, not the repo root) |
| `.gitignore` | Ignores `/backend/`, `/.php85/`, `/.analysis-tmp/` |
| `.prettierignore`, `eslint.config.js` | Exclude `backend/` from the frontend toolchain (its own JS broke `pnpm lint`) |

Money and auth needed **no frontend change** — the fixes were made server-side so the
existing Zod schemas and hooks stay authoritative.

---

## 4. Backend changes

| File | Change |
|---|---|
| `bootstrap/app.php` | `$middleware->statefulApi();` — the API now accepts Sanctum **session + CSRF** requests, not only bearer tokens |
| `routes/api/v1/compat.php` | **New.** `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/me` |
| `routes/api.php` | Mounts the compat routes inside the existing `v1` group |
| `app/Http/Controllers/Api/V1/Compat/AuthController.php` | **New.** Session login/logout/me returning the SPA's `Me` shape exactly (`id`, `name`, `email`, `global_roles`, `has_player_profile`, `email_verified`, `needs_onboarding`, `memberships`), with memberships built from `club_members` + `clubs` |
| `app/Http/Resources/CourtResource.php` | `hourly_rate` → decimal string |
| `app/Http/Resources/BookingResource.php` | `total_amount` → decimal string |
| `app/Http/Resources/PaymentResource.php` | `amount` → decimal string |
| `app/Http/Resources/SubscriptionPlanResource.php` | `price` → decimal string |
| `app/Http/Resources/TournamentResource.php` | `entry_fee` → decimal string |
| `app/Http/Resources/OpenPlaySessionResource.php` | **Bug fix:** `skill_level` → `skill_level_min` / `skill_level_max`; `price_per_player` → `fee` (decimal string). These attributes never existed on the model, which caused the 500 |
| `.env.example` | Added ports `5174` and `5175` to `FRONTEND_ALLOWED_ORIGINS` and `SANCTUM_STATEFUL_DOMAINS` |
| `packages/api/src/{notification,match,tournament,ranking,admin,admin-user}-schemas.ts` | Runtime Zod schemas for modules that only had TypeScript types; exported from `packages/api/src/index.ts` and passed by the matching hooks |
| `backend/app/Support/Compat/RatingRules.php`, `app/Models/RatingRule.php`, `app/Models/RatingAdjustment.php` | Editable initial rating, provisional-match count and K-factors, plus the manual-adjustment ledger |
| `backend/app/Http/Controllers/Api/V1/Compat/AdminRatingController.php` | `GET /admin/ratings`, `GET /admin/ratings/adjustments`, `POST /admin/ratings/adjust`, `GET`/`PUT /admin/rating-rules` |
| `backend/app/Http/Controllers/Api/V1/Compat/BookingController.php` | `POST …/payments/:payment/adjustments` and `adjustment_type` on refunds/corrections |
| `backend/database/migrations/2026_11_09_000006_create_rating_admin_tables.php` | `rating_rules` and `rating_adjustments`; `refunds.adjustment_type` |
| `BookingController`, `MatchController`, `TournamentController`, `OpenPlayController`, `CompetitionAdminController` | Added the missing `App\Support\Compat\NotificationService` imports found by the sweep |
| `app/Support/Compat/OrganizerLedgerView.php` | Eager-loads `Payment.user`, fixing the venue ledger/revenue 500 under lazy-loading protection |

---

## 5. Verification (against the running server)

| Check | Command | Result |
|---|---|---|
| Health | `GET /up` | **200** |
| Public facilities | `GET /api/v1/public/facilities` | **200**, seeded data (`Metro Arena Austin`) |
| Court list | `GET /api/v1/public/courts` | **200**, `"hourly_rate": "600.00"` (string, was `600.0`) |
| Open play (was 500) | `GET /api/v1/public/open-play` | **200**, `skill_level_min: "3.0"`, `skill_level_max: "4.5"` |
| CSRF bootstrap | `GET /sanctum/csrf-cookie` | **204**, `XSRF-TOKEN` cookie set |
| Session login | `POST /api/v1/auth/login` (`player@courtflex.test`) | **200**, returns `{id:"4", name:"Pete Player", …, memberships:[]}` |
| Session reuse | `GET /api/v1/me` with the same cookie jar | **200**, same `Me` object |
| Proxy path | `GET http://127.0.0.1:5174/api/v1/public/courts` through Vite | **200**, backend JSON |
| Proxy CSRF path | `GET http://127.0.0.1:5174/sanctum/csrf-cookie` | **204** |

Frontend checks from the repo root:

| Check | Result |
|---|---|
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm test` | **179 passed / 20 files** |

Playwright E2E was **not** run.

---

## 6. What is still modelled differently

The route-path gap is closed: all **161** real contract paths have a compat route. The mapping is
still worth recording because the two apps model some things differently:

| Frontend expects | Backend has |
|---|---|
| `Club` = venue: `tagline`, `rules`, `address`, `province`, `timezone`, `status`, `subscription_status`, `settings{…}` (20+ fields) | `Club` = community group: `name`, `slug`, `privacy`, `max_members`, `logo` |
| `Court.base_price` (money string), `court_code`, `status` | `Court.hourly_rate`, `court_type`, `surface_type`, `is_active` |
| `/clubs/:club/courts`, `/clubs/:club/courts/:court/availability` | `/api/v1/owners/courts`, `/api/v1/public/courts/:court/availability` |
| `/bookings`, `/bookings/quote`, `/bookings/:id` | `/api/v1/players/bookings`, `/api/v1/owners/bookings` |
| `/open-play/*` (33 routes) | `/api/v1/players/open-play` (index/join), `/api/v1/organizers/…` |
| `/admin/*` (40+ routes: plans, invoices, revenue, disputes, audit logs, rating rules) | `/api/v1/admin/{dashboard,tenants,subscriptions,analytics,audit-logs,settings}` |

The compat-route approach was chosen: the SPA keeps its resource paths and Laravel maps them to
venue, community, player and admin data. An adapter in `packages/api` was not needed, and the
only client changes are the runtime Zod schemas and the hooks that pass them.

Fields the backend did not store were added as real columns/migrations (`tagline`, `rules`,
`settings`, `court_code`, invoice payment/void fields, rating rules, refund adjustment type);
the remaining gaps are documented defaults, not invented responses.

### Final sweep (Group 24)

Group 24 loaded the frontend's real Zod schemas through Vite SSR and checked every live contract
response against them. All **160 paths in the mock manifest** passed, plus the frontend's
`POST /clubs/:club/bookings/:booking/payments/:payment/adjustments` path that was missing from
the manifest — **161 of 161** with **185 checks**. The harness used the running Laravel API on
`127.0.0.1:8000`; the seeded database was backed up first and restored byte-for-byte afterwards,
and the temporary `.analysis-tmp` harness was removed.

New runtime schemas cover notifications, matches, tournaments, rankings, admin billing/orgs and
admin users, so those modules now validate in the client instead of relying on hand-checking.
The sweep also found and fixed five controllers that called `NotificationService` without
importing it (booking receipt review, match disputes, tournament start, open-play notifications
and admin dispute resolution), and fixed the venue ledger/revenue 500 by eager-loading the
payment user. The rating-rule tables and admin rating endpoints, and the payment-adjustment
endpoint with its refund/correction type, are now part of the live contract.

Known limits of what is fixed today:

- `memberships` in `Me` is empty for the seeded player (no active `club_members` rows) and
  maps only `organizer`→`owner`, `manager`→`manager`; plain `member` rows are skipped
  because the SPA has no such role.
- `global_roles` returns `super_admin` only if that role name is present in
  `getAvailableRoles()`.
- Permissions for a club role are the full owner set; real authorization is still enforced
  server-side on the role routes.

---

## 7. Notes

- `backend/` is **gitignored** — it is its own repository, cloned into the project.
- `.php85/` is gitignored; XAMPP's PHP was not modified.
- The seeded demo passwords are test fixtures, not secrets, but the demo data must not be
  used in production.
- Frontend changes are **uncommitted** at the time of writing.

---

## 8. The compatibility layer (what makes the SPA work unchanged)

### The mapping that unlocks it

The SPA's **club is a venue**; this backend's venue data hangs off `tenant_id`, and its
`clubs` table is an unrelated *community group* with no courts. So:

```
frontend club_id   = backend tenant.id
frontend club slug = backend tenant.slug
frontend staff     = tenant_users + roles (owner, club_manager, staff)
```

Backend roles map onto the SPA's five keys: `owner→owner`, `club_manager→manager`,
`staff→front_desk | court_attendant | scorer`.

### Files added (all under `backend/`)

| File | Purpose |
|---|---|
| `routes/api/v1/compat.php` | Every SPA path, alongside the existing role-scoped routes |
| `app/Http/Controllers/Api/V1/Compat/AuthController.php` | Session login/logout/me |
| `…/Compat/ClubController.php` | `GET`/`PATCH /clubs/:club` |
| `…/Compat/CourtController.php` | Courts, hours, price rules, availability |
| `…/Compat/CourtExceptionController.php` | Closures |
| `…/Compat/StaffController.php` | Staff list/invite/role/remove |
| `…/Compat/PlayerDirectoryController.php` | Walk-in player search |
| `…/Compat/CalendarController.php` | One day of occupancy |
| `…/Compat/ReportController.php` | Daily takings |
| `…/Compat/BookingController.php` | Walk-in, payments, receipts, pay-at-court, cancel |
| `…/Compat/SubscriptionController.php` | Plan, entitlements, invoices |
| `…/Compat/Concerns/AuthorizesClub.php` | Membership guard (403 for other clubs) |
| `app/Support/Compat/Contract.php` | All transformers: money strings, times, booking/payment shapes |
| `app/Models/VenueProfile.php`, `CourtPriceRule.php`, `BookingReceipt.php` | New models |
| 4 migrations | `venue_profiles`, `court_price_rules`, `courts.court_code`, `courts.status`, booking source/payment columns, `booking_receipts` |
| `…/Compat/PlayerAuthController.php` | Register, verify, resend, forgot/reset password |
| `…/Compat/PlayerProfileController.php` | `GET`/`PATCH /player/profile` |
| `…/Compat/DiscoveryController.php` | Venue search, amenities, one court's page and availability |
| `…/Compat/PlayerBookingController.php` + `app/Support/Compat/PlayerBookingView.php` | Quote, booking, receipt, cancel, list and the venue day grid |
| `…/Compat/GuestBookingController.php` | Guest code, booking, find, receipt, cancel |
| `app/Models/GuestBookingCode.php` | Hashed six-digit guest codes |
| `…/Compat/OpenPlayController.php` | Session list/detail/create/edit, join/leave, cancel/approve/reject, add player, check-in/no-show/remove, organizer session list, participant payments/refunds, court fee |
| `app/Models/OpenPlayFeePayment.php`, `OpenPlayFeeRefund.php` | Session fee and court-fee ledger rows |
| 3 migrations | `bookings.user_id` nullable + guest columns, `guest_booking_codes`; open-play organizer/court/fee columns, `open_play_session_courts` and participant fee/queue columns; `open_play_fee_payments` and `open_play_fee_refunds` |
| `…/Compat/GeoController.php` | `GET /geo/:level` location pickers |
| `…/Compat/PlayerHomeController.php` | `GET /player/home` next game and home area |
| `…/Compat/CommunityController.php` | Club directory, club page, community create/edit, venue court options |
| `app/Support/Compat/CommunityView.php` | Directory/profile shapes for venues and communities |
| `…/Compat/MembershipController.php` | Join/leave, receipt upload, members list/detail, dues, member actions and plan CRUD |
| `…/Compat/OpenPlayQueueController.php` | Live queue read plus fill/finish/move/rest |
| `…/Compat/OrganizerMoneyController.php` | Organizer payments ledger and revenue report |
| `app/Support/Compat/MembershipView.php` | Plan, member, member-detail and history shapes |
| `app/Support/Compat/QueueView.php` | Queue board, courts, waiting/resting and recent games |
| `app/Support/Compat/OrganizerLedgerView.php` | Booking, session fee, court fee and dues ledger entries; revenue totals |
| `app/Models/ClubMembershipPlan.php`, `ClubMemberEvent.php`, `ClubMembershipPayment.php`, `OpenPlayQueueGame.php` | Membership plans/history/dues and queue games |
| migration | `club_membership_plans`, `club_member_events`, `club_membership_payments`, `open_play_queue_games`; member plan/period/application/payment/dues columns; participant queue order and `open_play_sessions.queue_version` |
| `app/Models/GeoLocation.php`, `database/seeders/GeoLocationSeeder.php` | PH geo reference rows (same IDs as the mocks) |
| `database/seeders/data/geo_ph.json.gz` | The full PSGC tree: 17 regions, 81 provinces + Metro Manila, 1,632 cities/municipalities, 41,964 barangays (482 KB gzipped) |
| `app/Support/Compat/MePayload.php` | The SPA's `Me` object from `tenant_users` + `player_profiles` |
| `app/Models/EmailVerificationCode.php`, `PlayerProfile.php` | New models |
| `database/seeders/DemoSubscriptionSeeder.php` | Starter trial for the demo venue |
| `database/seeders/DemoPlayerProfileSeeder.php` | Profiles for the four demo accounts |
| `…/Compat/OwnerSignupController.php` | Email code, code check, and venue provisioning |
| `app/Models/OwnerSignupCode.php` | Hashed owner sign-up codes |
| `…/Compat/PlayerClubController.php` | `GET /player/clubs` as `{club, membership, can_host}` |
| `…/Compat/PlayerSearchController.php` | Global `GET /players` name search |
| 2 migrations | `owner_signup_codes`; `venue_profiles.barangay_id` |
| `…/Compat/AdminDashboardController.php` | Platform counts, revenue, trials ending, review queue, activity |
| `…/Compat/AdminOrgController.php` | Admin venue/club list, detail and decisions |
| `…/Compat/AdminUserController.php` | User search/detail, suspension/reactivation, password reset |
| `app/Support/Compat/AdminView.php` | Admin contract shapes from tenants, clubs, users and audit rows |
| `…/Compat/Concerns/AuthorizesPlatformAdmin.php` | Super Admin guard |
| `app/Models/UserSuspension.php` | Active and lifted suspension rows |
| `app/Http/Middleware/EnsureCompatAccountActive.php` | Ends a suspended account's session with 401 |
| migration | `venue_profiles.submitted_at`; `user_suspensions` |
| `…/Compat/AdminBillingController.php` | Admin plans, subscriptions, trial extensions, plan changes, invoices and revenue |
| `app/Support/Compat/BillingView.php` | Billing contract shapes, money strings, invoice status mapping and revenue months |
| migration | `subscription_invoices.due_at/payment_method/payment_reference/void_reason`; nullable `subscription_plans.max_courts/max_staff` |
| `…/Compat/PlatformController.php` | Public settings/announcements, admin settings, announcements and audit log |
| `app/Support/Compat/PlatformView.php` | Settings defaults, support line, announcement status and contract shape |
| `app/Models/Announcement.php`, migration | Announcement rows with audience, tone, start/end and author |
| `…/Compat/TournamentController.php` | Tournament list/detail, hosting options, venue list, create, register, withdraw, start and cancel |
| `…/Compat/RankingController.php` | Country/city leaderboards and ranking areas |
| `app/Support/Compat/CompetitionView.php` | Summary/detail, entries, draws, standings, registration checks, host permissions and rankings |
| `app/Support/Compat/TournamentDraw.php` | Single-elimination, round-robin and pool draws with bye advancement and linked match creation |
| `…/Compat/MatchController.php` | Create, list, detail, events, start, score, undo, submit, confirm, dispute, verify, scorer, void and stats |
| `…/Compat/CompetitionAdminController.php` | Dispute list, keep/void resolution and result reversal |
| `app/Support/Compat/MatchScoring.php` | JavaScript scoring/ELO port: side-out, rally, best-of-3, undo replay and rating changes |
| `app/Support/Compat/MatchEngine.php` | Match lifecycle, immutable events, confirmation, rating ledger, reversal, totals and tournament advancement |
| `app/Support/Compat/MatchView.php` | Contract shapes for matches, events, results, admin disputes and stats |
| `app/Models/GameMatch.php`, `MatchPlayer.php`, `MatchEvent.php`, `MatchConfirmation.php`, `MatchRatingChange.php` | Match, roster, event, confirmation and rating-ledger models |
| migration | `matches`, `match_players`, `match_events`, `match_confirmations`, `match_rating_changes`; `tournament_matches.match_id`; per-format `player_statistics` counters |
| `…/Compat/NotificationController.php` | Inbox, mark-one read, read-all and preferences |
| `app/Support/Compat/NotificationService.php` | Notification creation, default preferences, contract payload and player-only delivery |
| `app/Models/AppNotification.php`, `NotificationPreference.php` | Notification rows and per-category preferences |
| migration | `app_notifications`, `notification_preferences` |

### Verified paths (curl, owner session)

`POST /auth/login` · `POST /auth/logout` · `GET /me` · `GET|PATCH /clubs/:club` ·
`GET|POST /clubs/:club/courts` · `GET|PATCH /clubs/:club/courts/:court` ·
`PUT …/hours` · `PUT …/price-rules` · `GET …/availability` ·
`GET|POST /clubs/:club/court-exceptions` · `DELETE …/:id` ·
`GET|POST /clubs/:club/staff` · `PATCH|DELETE …/:membership` ·
`GET /clubs/:club/players` · `GET /clubs/:club/calendar` · `GET /clubs/:club/reports/daily` ·
`GET|POST /clubs/:club/bookings` (detail, walk-in) · `POST …/payments` · `GET /clubs/:club/receipts` ·
`POST …/receipt/approve|reject` · `POST …/pay-at-court` · `POST …/cancel` ·
`GET /clubs/:club/subscription` · `POST /auth/register` · `POST /auth/verify` ·
`POST /auth/verify/resend` · `POST /auth/forgot-password` · `POST /auth/reset-password` ·
`GET`/`PATCH /player/profile` · `GET /discovery/courts` · `GET /discovery/amenities` ·
`GET /courts/:court` · `GET /courts/:court/availability` · `GET /bookings/quote` ·
`POST /bookings` · `GET /bookings/:id` · `POST /bookings/:id/receipt|cancel` ·
`GET /player/bookings` · `GET /venues/:slug/booking-day` · `POST /guest/code` ·
`POST /guest/bookings` · `POST /guest/booking` · `POST /guest/booking/receipt|cancel` ·
`GET|POST /open-play` · `GET|PATCH /open-play/:id` · `POST /open-play/:id/:action` ·
`POST /open-play/:id/participants` · `POST …/:participant/:action` ·
`GET /organizers/:type/:id/sessions` · `POST …/:participant/payments|refund` ·
`POST /open-play/:id/court-fee` · `GET /geo/:level` · `PATCH /player/location` ·
`GET /player/home` · `GET /discovery/clubs` · `GET /discovery/clubs/:type/:slug` ·
`GET /venues/:venue/court-options` · `POST /owner-signup/code|verify` · `POST /owner-signup` ·
`GET /player/clubs` · `GET /players` · `GET /admin/dashboard` · `GET /admin/venues` ·
`GET /admin/venues/:id` · `POST …/decision` · `GET /admin/clubs` · `GET /admin/clubs/:id` ·
`POST …/decision` · `GET /admin/users` · `GET /admin/users/:id` · `PATCH …/status` ·
`POST …/password-reset` · `GET|POST /admin/plans` · `PATCH /admin/plans/:code` ·
`GET /admin/subscriptions` · `GET /admin/subscriptions/:id` ·
`POST …/extend-trial|change-plan` · `GET /admin/invoices` · `POST …/mark-paid|void` ·
`GET /admin/revenue` · `GET /platform/settings` · `GET|PUT /admin/settings` ·
`GET|POST /admin/announcements` · `PATCH /admin/announcements/:id` ·
`POST …/end` · `GET /announcements` · `GET /admin/audit-logs` ·
`GET /tournaments` · `GET /tournaments/:id` · `GET /tournaments/hosting-options` ·
`GET /clubs/:club/tournaments` · `POST /tournaments` ·
`POST …/:id/register|withdraw|start|cancel` · `GET /rankings` · `GET /rankings/areas` ·
`GET /player/matches` · `GET /clubs/:club/matches` · `POST /matches` ·
`GET /matches/:id` · `GET …/events` · `POST …/start|score-events|undo|submit-result` ·
`POST …/confirm-result|dispute|verify|scorer|void` · `GET /players/:player/stats` ·
`GET /admin/disputes` · `POST /admin/matches/:id/resolve|reverse` ·
`POST /communities` · `PATCH /communities/:id` · `POST /organizers/:type/:id/join|leave` ·
`POST /organizers/community/:id/membership/receipt` ·
`GET /organizers/:type/:id/members` · `GET …/members/:member` ·
`POST …/members/:member/dues` · `POST …/members/:member/:action` ·
`GET|POST /organizers/:type/:id/plans` · `PATCH …/plans/:plan` ·
`GET|POST /open-play/:id/queue` (`fill|finish|move|rest`) ·
`GET /organizers/:type/:id/payments` · `GET …/reports/revenue` ·
`GET /notifications` · `POST /notifications/:id/read` · `POST /notifications/read-all` ·
`GET|PUT /notification-preferences`

Notable behaviours proven: money is `"600.00"` everywhere; a price rule makes the 17:00 slot
`"900.00"` while 06:00 stays `"600.00"`; a closed weekday returns `null` opening times and no
slots; approving a receipt records the payment and flips the booking to `paid`; rejecting it
leaves it `unpaid`; cancelling writes status history and a second cancel is refused; a club the
caller does not run returns `403`. A 16:30 booking that crosses 17:00 quotes as two lines
(`"300.00"` at `"600.00"` + `"450.00"` at `"900.00"`). Someone else taking the slot is
`409 slot_taken` with up to six alternatives, never a leak of the other booking; your own clash
is 422. Availability and the day grid compare the UTC-stored bookings against the club's
wall-clock hours (both sides fixed in `BookingAvailabilityService` this session), so a booked
slot reads `booked` and frees again on cancel.

Group 19 proved the platform settings save and read back publicly, paused sign-ups refuse a
new code with the saved support contact, announcements respect audience and time windows,
may be edited or ended once, and the audit log filters and searches its 25-row pages. The 43
checks used temporary announcements and test settings; both were removed/restored afterwards.

Group 20 ran 92 checks through the full venue-hosted tournament lifecycle: create with
validation, public detail by id and slug, anonymous/duplicate registration guards, withdraw and
re-register, a second entry, the organizer-only start, the seeded single-elimination Final, the
repeat-start and post-draw-withdraw guards, short-reason rejection, cancellation and voiding the
unplayed match. A second tournament was hosted by the demo community, entered as doubles with
partners, started by the community organizer and checked for both partner names in the draw,
then cancelled. Country and city rankings were checked anonymously and signed in, including a
player's own rank and every home area. Both temporary tournaments were deleted afterwards; the
seeded tournament was untouched.

Group 21 ran 99 API checks through casual and competitive creation, public detail and event
history, side-out doubles scoring, idempotent retries, undo, immediate casual completion,
competitive confirmation/dispute/verify, admin keep and void, compensating reversal, venue
scoping, player stats, and single-elimination, round-robin and pool-knockout draws. A further
10 checks covered confirmation and scorer changes, and 15 checked the PHP scoring/ELO port
against the JavaScript rules. The draw checks found that a Final with one semifinal winner was
being treated as a bye and never got a match; byes are now restricted to the opening knockout
round. All temporary matches and tournaments were deleted and the seeded statistics restored.

Group 22 ran 55 checks through the Vite proxy: venue join/leave/members/plans answered 404, a
community was created and edited, plans were created and updated with one recommended plan,
a free open join activated immediately, a GCash join waited for a receipt, a rejected receipt
was resubmitted and confirmed, an in-person join was approved with dues still owed, dues were
recorded, a member was renewed/suspended/reactivated, non-owner admin promotion was refused,
and leave/rejoin worked. The community ledger and revenue matched the recorded dues, the venue
ledger/revenue answered for its owner, and the queue filled, finished with a winner, requeued,
reordered, rested and un-rested players while bumping its version. All temporary clubs, plans,
members, dues, sessions and games were deleted, and the seeded community fields/payment options
were restored.

Group 23 ran 25 checks through the Vite proxy: anonymous access returned 401; preferences read
the contract defaults; invalid preferences returned 422 with every bad category; a competitive
match submitted by one player produced `result_to_confirm` for the other side; marking one read
and then all read changed the unread count correctly; another player's notification returned
404; confirmation produced the winner's `result_official` with the rating change in the body;
saved preferences read back; and switching `matches` off suppressed the next result. The two
temporary matches and their notifications/preferences were deleted, and the two players'
`player_statistics` rows were restored.

Group 24 ran the final schema-by-schema sweep: **185 checks**, **160/160 manifest paths** and the
payment-adjustment route, **161/161 contract paths**. Every response was parsed with the real
frontend Zod schema, not a hand-written approximation. The flow created and cleaned up a
venue, community, court, staff member, member plans and joins, bookings (player, guest, walk-in,
receipt and staff-side), open-play sessions (checks-in, fees, refund, queue fill and court fee),
a tournament with registration/withdrawal/start/cancel, four matches covering score/undo/
confirm/dispute/verify/scorer/void/reverse, and admin billing/platform/rating operations. It
found five missing `NotificationService` imports (booking receipt approval, match dispute,
tournament start, open-play notifications, admin dispute resolution), the venue ledger 500 from
lazy-loading `Payment.user`, and six missing contract pieces around admin ratings and payment
adjustments. The database was backed up before the run and restored afterwards; seeded counts
returned to 12 users, 2 tenants, 1 community, 12 bookings, 0 matches, 1 tournament and 4
open-play sessions.

### Defaults, not inventions (documented because the data does not exist)

- `reservation_id` = booking id — no separate reservation table here.
- `discount` always `"0.00"` — no discount column.
- A court with no stored hours reads as 06:00–22:00 for that weekday.
- `settings` fall back to `Contract::defaultSettings()` until saved.
- `SubscriptionInvoice.due_at` is a real column now; invoices created before the migration fall back to their issue date. Payment method, payment reference and the void reason are stored too, and `pending`/`failed` statuses read as `issued`/`overdue`.
- Staff walk-ins still need a player account (422 without one); guest *booking* is its own
  flow: `bookings.user_id` is nullable and `guest_name/guest_phone/guest_email` store the guest.
- Guest codes are logged, not emailed (`MAIL_MAILER=log`): six digits, ten-minute life, one use,
  five wrong tries. A code is only consumed when the booking is written.
- Guest booking is per venue (`allow_guest_booking`); the demo venue is on and carries demo
  GCash/Maya wallet details.
- "Find my booking" locks a booking code for fifteen minutes after ten wrong emails
  (cache-backed), so a code cannot be brute-forced.
- `adjustments` only ever `refund` (from the `refunds` table).
- Open-play money is a separate ledger (`open_play_fee_payments` + `open_play_fee_refunds`), not
  the booking `payments`/`refunds` tables. A payment may not exceed the participant's outstanding
  `fee_due`; a refund may not exceed what that participant still holds, needs a reason, and is
  applied newest-payment-first. A community session's `court_fee` is priced from the court price
  rules when the session is saved; a venue-run session has `court_fee "0.00"`.
- Verification codes and reset links are logged, not emailed (`MAIL_MAILER=log`).
- `home` comes from `geo_locations`, seeded from the PSGC API with the whole country: 17 regions,
  81 provinces, 1,632 cities/municipalities and 41,964 barangays, using PSGC codes and the SPA's
  `r-/p-/c-/b-` ID convention. NCR has no provinces in PSGC, so its 17 cities sit under a
  "Metro Manila" district node (`p-137400000`, the same one the mocks use) to keep the picker's
  province step complete. Two independent cities, Isabela City and Cotabato City, have no province
  in PSGC; because the chain requires one they are omitted rather than filed under a province they
  do not belong to. Re-running `GeoLocationSeeder` replaces the table from
  `database/seeders/data/geo_ph.json.gz`; `database/seeders/geo/build.php` regenerates that file,
  downloading the PSGC payloads to a temporary folder and removing them again.
- A player is onboarded once a `player_profiles` row exists. A new barangay resets
  `location_verified` to false, because rankings only trust a checked home.
- Community profiles read real plans and the viewer's membership. Players see active plans; a
  manager also sees inactive ones. A member's `plan`/`payment` come from the membership row, and
  `stats.games_played` counts finished queue games. The extra community profile columns (tagline,
  city, province, contact, join policy, cancellation hours) still default to empty / `"open"` /
  12 until a community is edited.
- A password reset ends the current session, because `AuthenticateSession` would otherwise
  answer the next request with 401 before the route runs.
- A venue's map pin and amenities now live on `venue_profiles`; the demo venue gets Austin
  coordinates and nine amenities from `DemoVenuePinSeeder`. A venue with no pin is hidden from
  search and its courts return 404, rather than inventing a location.
- Owner sign-up codes are logged, not emailed (`MAIL_MAILER=log`): six digits, ten minutes, five
  wrong tries, one use, 60 seconds between sends. The owner's email must be unused and must match
  the verified code. The new account starts with `email_verified_at` set and no player profile.
- A signed-up venue is an active tenant with a `pending_review` profile: players cannot find it,
  its owner can still open the portal. It gets a required `main` facility row, its first 1–10
  courts with seven operating-hour rows, the owner role, and the seeded Starter plan. The
  contract's trial starts on approval; the backend starts it at sign-up (14 days, like
  `DemoSubscriptionSeeder`) and the admin approval resets `trial_ends_at`, so a venue that waited
  in review still gets the full trial.
- Sign-up accepts 1–10 courts per the contract even though Starter reads `max_courts:4`; the
  limit is reported in entitlements but not enforced during sign-up. Changing a venue's plan
  enforces the new plan's court and staff limits.
- Admin billing stores null plan limits as "no limit". Older feature-slug lists map to the
  contract's three booleans (`open_play`, `tournaments`, and `analytics`/`advanced_reports` for
  advanced reports). The portal only edits monthly plans.
- The Super Admin is the backend `system_admin` role in the `platform-admin` tenant; `/me`
  reports it as `global_roles:["super_admin"]`. That tenant is excluded from admin venue lists,
  counts and revenue.
- Admin venue status comes from `venue_profiles.status` (tenant status only as a fallback); club
  status comes from `clubs.status`. `venue_profiles.submitted_at` is written at owner sign-up and
  is the real submission time — venues that predate sign-up read `null`.
- A suspension is an active `user_suspensions` row (`lifted_at` null). It sets
  `account_status=suspended`, deletes the account's sessions and API tokens, blocks sign-in with
  the reason, and answers any surviving compat session with 401. Reactivation lifts the row and
  keeps the history.
- A declined or suspended community's reason lives in the audit entry, because `clubs` has no
  `status_reason` column. A venue's reason is also stored on its profile, which the owner sees.
- Admin revenue: MRR from active subscriptions only; invoices paid this month in Asia/Manila;
  unpaid invoices pending/failed; booking payments verified/paid this month less completed
  refunds. The demo venue is trialing, so MRR is `"0.00"`.
- `counts.disputes` counts matches currently in `disputed`. The admin user list is not paginated,
  matching the SPA.
- An account with no verified email reads `unverified`; otherwise active/suspended follows
  `account_status` and the active suspension.
- Platform settings are stored in `platform_settings` and default to a 14-day trial, open
  sign-ups, `support@courtflex.test` and `0917 555 0100` until saved. Trial length applies to
  new sign-ups and approvals; closing sign-ups returns 403 from both owner sign-up calls. The
  saved support contact appears in that refusal and in the suspended-account sign-in message.
  The picked barangay is stored on `venue_profiles.barangay_id`.
- Announcements live in `announcements`; `status` is computed from `starts_at`/`ends_at` rather
  than stored. Editing or ending an already-ended announcement is 409. The audit log pages 25
  entries at a time and separates billing/competition actions from target-type filters.
- Global `/players` returns `phone_last4:null`, matching the mock; only the venue-scoped
  `/clubs/:club/players` search returns last-four digits.
- A tournament's `venue_id` is the tenant where play happens; `host_type`/`host_id` record
  whether a venue or a community club runs it. Seeded/legacy rows fall back to `tenant_id` for
  host and venue, `max_teams` (at least 8) for capacity, all venue courts for `court_ids`, and
  11 / win-by-2 / best-of-1 / side-out for game rules. Entry fees are paid at the venue; there
  is no tournament payment ledger.
- Tournament draws are stored in `tournament_matches` for single elimination, round robin and
  pool play. Start seeds by rating, creates byes and advances them. Played results link each slot
  to an ordinary `matches` row and advance its winner; a later slot with one known side is waiting,
  not a bye, so a Final is created when both semifinals finish. A pool-knockout bracket is built
  only after all pool results are official (the top two per pool). Round-robin/pool standings only
  count matches with `winner_id` set.
- Rankings read the saved home chain in `geo_locations`. `location_verified` is not enforced
  because no verification endpoint exists yet, so an unverified saved home still lists. Country
  defaults to `ph`; boards include profiles with `matches_played > 0`, and `private` profiles
  are hidden.
- `singles_rating`/`doubles_rating` are stored columns backfilled from `current_rating`;
  per-format games, wins and losses update when a rated result is official, while casual results
  count only in the overall totals. `movement` is `null` until weekly rating snapshots exist.
- In-app notifications live in `app_notifications` (UUID ids) and preferences in
  `notification_preferences`. Missing preference rows read as the mock defaults: all in-app on,
  email on only for bookings. Only accounts with a `player_profiles` row receive notifications.
  The inbox is the newest 100 and its unread count covers that page. Email is stored for a future
  transport and is not sent (`MAIL_MAILER=log`). Seeded accounts start with an empty inbox: the
  mock's three demo rows are not copied because no matching events exist here.
- Notifications are created by result submission, official results, disputes, Super Admin dispute
  decisions, booking receipt approval/rejection, waitlist promotion, membership activation,
  tournament draws and newly ready tournament matches. An in-app category switched off suppresses
  new rows.

### Live API and email delivery (Group 25)

The browser apps always use Laravel now: the MSW startup, mock panel, mock worker and mock-only
hints were removed, and the player/admin packages no longer depend on `@courtflex/mocks`. The
package remains only as a test fixture for the unit suites.

Super Admin **Settings → Email delivery** stores SMTP host, port, username, encrypted password,
encryption, from address/name and a test recipient. The API returns `password_set`, never the
password. A test send exercises the same mailer as real codes. Verification, password reset, guest
booking and owner sign-up codes use this mailer; if SMTP is off or delivery fails they fall back to
`storage/logs/laravel.log` so local development still works. The same panel has a **Verify new
player emails** switch: when skipped, registration marks the account verified immediately and does
not issue a code; existing unverified accounts can still verify. A focused feature test covers both
registration paths. Transactional emails use the CourtFlex night-session theme: embedded wordmark,
deep court-blue surfaces, gold action buttons, a green brand kicker, and a large gold code block
when a six-digit code is present.

### Remaining limitations

The final schema-by-schema sweep is complete: every contract path is live and every checked
response matches its Zod schema. `TODO.md` records the same result.

Open-play status now follows the clock: a stored `published` session reads `live` between
`starts_at` and `ends_at`, and `completed` after `ends_at`, matching the SPA mock without a
scheduled job or rewriting the row. `pending_approval`, `cancelled` and `rejected` keep their
explicit status. Open-play limits recorded while building it: sessions do not yet reserve courts
in availability, and a participant without a player profile reads `skill_level:"intermediate"`. Payments, refunds and
court fees are stored and read back from the fee ledger. A queue game reports `match:null`
because the contract makes a linked scored match optional. Court fees for community sessions are
attributed to the venue that hosts them, not to the community. Freshly restored databases have
no `rating_rules` row until the first admin save; the API reads the documented defaults
(1350 initial, 5 provisional matches, K=40/24) until then.
