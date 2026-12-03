# TODO — making the frontend and backend match

The frontend contract is defined by `packages/mocks/src/handlers*.ts` (165 routes,
4 of them mock-only, so 161 real paths) plus the Zod schemas in
`packages/api/src/schemas.ts`. The backend serves 126 role-scoped routes under `/api/v1/{role}/…` plus the compatibility layer that exposes the SPA's paths.

**Status: all 161 real contract paths are live and verified, and the three browser apps now run against Laravel only. Every area is integrated — auth, the venue portal, player accounts, profiles, location and home, discovery and the club directory, player bookings, guest booking, owner sign-up with player clubs/search, the Super Admin review, billing and platform desks, tournaments and rankings, matches and live scoring, all of open play (sessions, registration, running a session, participant fees, refunds and court fees, club membership and plans, the live queue, and organizer payments and revenue), and the notification inbox and preferences. Group 24 completed the final schema-by-schema sweep: 160 manifest paths plus the payment-adjustment route used by `packages/api` (161 total) passed 185 checks against the live API; no remaining path failed. Group 25 removed the browser mock runtime, added database-backed SMTP settings in the Super Admin portal, a test-send action, real transactional email delivery, and a switch for requiring new-player email verification.**

## Decision that the whole list depends on

The frontend's **club is a venue**. In this backend, venue data (courts, bookings, payments,
staff, subscription) hangs off `tenant_id`; the `clubs` table is a separate *community group*
with no courts. So the compatibility layer maps:

```
frontend club_id   =  backend tenant.id
frontend club slug =  backend tenant.slug
```

Backend role names map to the SPA's five: `owner→owner`, `club_manager→manager`,
`staff→front_desk | court_attendant | scorer`.

Starting a community club (`POST /communities` and the legacy `POST /organizers/clubs`) is for
organizers and admins only: the user needs the `club_manager` role or `system_admin`. Players,
venue staff and venue owners get a 403 with the reason, and `Me.can_start_club` tells the app
whether to offer the button.

Organizer tools live in their own area at `/organizer` with their own shell (`OrganizerLayout`) and
dashboard: Dashboard, My clubs, My sessions, My tournaments and My profile (account card and phone avatar
link to it too, as in the player app), plus start a club, manage a club, host a session,
run a session (check-in, fees, live queue), run a tournament (`/organizer/tournaments/new`) and open
a tournament's page to start it or cancel it (`/organizer/tournaments/:slug`), and open a draw or
queue match to score it (`/organizer/matches/:matchId`) — all inside that
shell, so none of it drops the organizer into the player app. Public pages stay public for them,
rendered as the public site rather than inside the player app, and the public header shows an
`Organizer` button back to the dashboard instead of `Sign in` / `Join CourtFlex`. No player menus appear
there, and the player app's sidebar has no organizer items — a player who runs a club gets an
"Organizer dashboard" link in the account card and a shortcut on Profile.

An organizer is its own kind of account, like venue staff: `is_organizer` comes from the
`club_manager` role, signing in lands on `/organizer`, the player app sends those accounts to the
organizer dashboard instead of treating them as players, they skip player onboarding, and there is
no "Player app" link in their shell. `Me.can_organize` still covers admins and club owners, and a
player who opens `/organizer` is told it is for organizers. `/clubs/new`,
`/clubs/:type/:slug/manage`, `/sessions/new` and `/sessions/:id/edit` redirect into the area, and
the demo `organizer@courtflex.test` holds the `club_manager` role so it signs in as an organizer.

Every organizer list only shows what that account runs: clubs through `club_members`
ownership/admin, open play through `?scope=hosted`, tournaments through `GET /tournaments?hosted=1`
(`can_manage` is on every tournament summary). The API refuses edits and cancels on another
organizer's club, session or tournament with 403, so hiding the row is not the only guard.

- [x] **1. Auth** — `POST /auth/login`, `POST /auth/logout`, `GET /me` over Sanctum session cookies
- [x] **2. Foundation** — club↔tenant mapping, `App\Support\Compat\Contract` transformers, membership authorization
- [x] **3. Venue profile** — `GET` + `PATCH /clubs/:club` (`venue_profiles` table: tagline, rules, address, city, province, timezone, cover, status, settings)
- [x] **4. Courts** — list, create, detail, patch, hours, price rules (6 paths; `court_price_rules`, `courts.court_code`, `courts.status`)
- [x] **5. Court exceptions** — list, create, delete (3 paths)
- [x] **6. Staff** — list, invite, change role, remove (4 paths), with the self-demote/self-remove guard
- [x] **7. Calendar and reports** — `GET /clubs/:club/calendar`, `/reports/daily`, `/clubs/:club/players` (3 paths)
- [x] **8. Staff-side bookings** — detail, walk-in, record payment, receipts list, approve/reject, pay-at-court, cancel (7 paths; `booking_receipts` table + booking source/payment columns)
- [x] **9. Club subscription** — `GET /clubs/:club/subscription` (plan, entitlements, invoices; `DemoSubscriptionSeeder` gives the demo venue a Starter trial)
- [x] **10. Player auth** — register, verify, verify/resend, forgot-password, reset-password (5); `email_verification_codes` table, `player_profiles` table, codes and reset tokens hashed
- [x] **11. Player profile, location and home** — `GET`/`PATCH /player/profile`, `PATCH /player/location`, `GET /geo/:level`, `GET /player/home` (5 paths); a home is a barangay in the new `geo_locations` table, and `location_verified` resets whenever it changes. The table is the full PSGC tree: 17 regions, 81 provinces plus a Metro Manila district node for NCR's 17 province-less cities, 1,632 cities/municipalities and 41,964 barangays; Isabela City and Cotabato City are independent cities with no PSGC province, so the pickers leave them out
- [x] **12. Discovery** — courts, amenities, `GET /venues/:slug/booking-day`, the club directory, one club's page and `GET /venues/:venue/court-options` (6 of 6); communities come from `clubs`, venues from tenants
- [x] **13. Public court** — `GET /courts/:court`, `/courts/:court/availability` (2 paths); the venue pin and amenities now live on `venue_profiles`
- [x] **14. Player bookings** — quote, create, receipt upload, get, cancel, `GET /player/bookings` (6); your own clash is 422, someone else taking the slot is 409 `slot_taken` with alternatives
- [x] **15. Guest booking** — code, bookings, booking, receipt, cancel (5); `bookings.user_id` is nullable with `guest_name/guest_phone/guest_email`, and `guest_booking_codes` holds hashed six-digit codes
- [x] **16. Owner signup, player clubs, player search** — code, verify and sign up (3), `GET /player/clubs`, `GET /players` (5); `owner_signup_codes` holds hashed codes, a new venue is a tenant with a `pending_review` profile, a main facility, its first courts and hours, the owner role and a Starter trial, and `venue_profiles.barangay_id` keeps the picked barangay
- [x] **17. Admin venues and users** — venue and club list/detail/decision (6), dashboard (1), user search/detail/status/password-reset (4); approving a pending venue starts its full trial, suspending hides it and blocks owner changes, and suspending an account ends its sessions and shows the reason at sign-in
- [x] **18. Admin billing** — plans, subscriptions, extend-trial, change-plan, invoices, mark-paid, void, revenue (11); plan limits can be unlimited, invoices now store due date/payment method/reference/void reason, and every change is audited
- [x] **19. Admin platform** — settings, announcements CRUD/end, audit logs (9); settings now persist trial length/sign-up state/support contact, announcements are audience- and time-aware, and every announcement or settings change is audited
- [x] **20. Tournaments and rankings** — list, detail, hosting options, venue list, create, register, withdraw, start and cancel (9), plus country/city rankings and ranking areas (2); `tournament` host/venue/game/capacity/pools/draw columns and a real bracket, round-robin and pool stage, with saved-home ranking boards and per-format ratings
- [x] **21. Matches** — create, score, submit, confirm, dispute, verify, void, scorer, stats (17); immutable score events, side-out/rally and best-of-3 replay, ELO on official competitive and tournament results, Super Admin dispute keep/void and reversing a result with compensating entries, and tournament draw slots linked to ordinary matches
- [x] **22. Open play** — all 33: sessions and registration, running a session, participant fee/refund/court-fee ledger, community create/edit, membership join/receipt/leave, members list/detail/dues/actions, plan CRUD, `GET`/`POST /open-play/:id/queue`, and organizer payments/revenue; venue variants of join/leave/members/plans answer 404 like the mocks
- [x] **23. Notifications** — list, mark read, read-all, preferences (5); in-app rows are created by match results/disputes, booking receipts, waitlist promotion, membership activation and tournament draws/next matches
- [x] **24. Final verification** — every path checked against its Zod schema; `FIXED.md` updated. The harness loaded the real frontend schemas through Vite SSR and exercised auth, geo, bookings and guest bookings, owner sign-up, community membership, courts/staff/closures, open play (including queue, fees, refunds and court fee), tournaments, matches, notifications and every admin desk. 160 manifest paths plus the payment-adjustment route (161 total) answered successfully; missing runtime schemas were added for notifications, matches, tournaments, rankings, admin billing/organisations, admin users, and the new admin rating controls. The sweep also fixed five missing `NotificationService` imports and confirmed the rating-rule and payment-adjustment endpoints.
- [x] **25. Live-only runtime and email delivery** — the browser apps no longer load MSW, carry mock controls/hints or ship the mock worker; `@courtflex/mocks` remains only as a test fixture. Super Admin **Settings → Email delivery** stores encrypted SMTP settings, sends a test email, and toggles whether new player accounts must verify their email. Verification, reset, guest booking and owner sign-up codes use the configured mailer; when delivery is off they fall back to the Laravel log. Emails use the CourtFlex night-session theme with an embedded wordmark, court-blue surfaces, gold actions and a highlighted code block. Player registration skips the code and marks the account verified when the switch is off.

## Coverage so far

| Area | Paths covered |
|---|---|
| Auth (`/auth/login`, `/auth/logout`, `/me`, register, verify, resend, forgot, reset) | 8 |
| Player profile, location, geo and home (`/player/*`, `/geo/:level`) | 5 |
| Discovery and public court (`/discovery/courts`, `/discovery/amenities`, `/courts/:court*`) | 4 |
| Club directory and club pages (`/discovery/clubs*`) | 2 |
| Venue court options (`/venues/:venue/court-options`) | 1 |
| Venue portal (`/clubs/:club/…`) | 27 |
| Player bookings (`/bookings/*`, `/player/bookings`) | 6 |
| Booking grid (`/venues/:slug/booking-day`) | 1 |
| Guest booking (`/guest/*`) | 5 |
| Open play sessions and registration | 8 |
| Open play fee ledger (payments, refunds, court fee) | 3 |
| Open play membership, plans, live queue and organizer money | 22 |
| Owner signup, player clubs and search (`/owner-signup/*`, `/player/clubs`, `/players`) | 5 |
| Admin venues, clubs, decisions, dashboard, users, status and password reset | 11 |
| Admin billing plans, subscriptions, invoices and revenue | 11 |
| Admin platform settings, announcements and audit log | 9 |
| Tournaments and rankings (`/tournaments*`, `/clubs/:club/tournaments`, `/rankings*`) | 11 |
| Matches, scoring, stats and disputes (`/matches*`, `/player/matches`, `/clubs/:club/matches`, `/players/:id/stats`, `/admin/disputes`, `/admin/matches*`) | 17 |
| Notifications (`/notifications*`, `/notification-preferences`) | 5 |
| **Total** | **161 of 161** |
| Remaining | 0 |

## Verified in this session (curl against `http://127.0.0.1:8000`)

| Path | Result |
|---|---|
| `POST /api/v1/auth/login` (owner) | 200, `Me` shape |
| `GET /api/v1/clubs/2` | 200, 19 contract fields incl. `settings` |
| `PATCH /api/v1/clubs/2` | 200, tagline/city/province/settings read back |
| `GET /api/v1/clubs/2` (club 1, not a member) | 403 |
| `GET /api/v1/clubs/2/courts` | 200, `base_price:"600.00"` |
| `POST /api/v1/clubs/2/courts` | 201 |
| `PATCH .../courts/4` status maintenance | 200, reads back `maintenance` |
| `PUT .../courts/1/hours` | 200, closed day reads back `null` times |
| `PUT .../courts/1/price-rules` | 200, 17:00 slot prices at `"900.00"`, 06:00 at `"600.00"` |
| `GET .../courts/1/availability?date=…` | 200, slots with offset timestamps |
| `GET/POST/DELETE /clubs/2/court-exceptions` | 200 / 201 / 200 |
| `GET /clubs/2/staff` | 200, `owner` + `front_desk`, `is_you` correct |
| `POST /clubs/2/staff` | 201, invited |
| `PATCH /clubs/2/staff/4` role manager | 200 |
| `PATCH /clubs/2/staff/2` (self) | 422 guard |
| `DELETE /clubs/2/staff/4` | 200 |
| `GET /clubs/2/players?search=player` | 200 |
| `GET /clubs/2/calendar?date=…` | 200, courts + blocks + closures |
| `POST /clubs/2/bookings/walk-in` | 201, stored UTC, total pro-rated |
| `POST .../bookings/:id/payments` | 201, `partially_paid`, balance recalculated |
| `POST .../bookings/:id/receipt/approve` | 200, auto-records payment → `paid` |
| `POST .../bookings/:id/receipt/reject` | 200, reason stored, still `unpaid` |
| `POST .../bookings/:id/cancel` | 200, status history written, repeat → 422 |
| `GET /clubs/2/reports/daily` | 200, `collected_total`, `by_method` |
| `GET /clubs/2/subscription` | 200, plan `starter`, price `"1499.00"`, 5 entitlements, `trial_days_left: 13` |
| `POST /auth/register` | 201, signs the player in, `has_player_profile:false`, `needs_onboarding:true`, duplicate email 422 |
| `POST /auth/verify` | wrong code 422 with tries left; 5th wrong 429; right code 200 (`email_verified:true`); repeat 200 |
| `POST /auth/verify/resend` | 200 `{resend_after_seconds:60}`; an immediate second call 429 |
| `POST /auth/forgot-password` | 200 for known *and* unknown emails (no account enumeration); malformed email 422 |
| `POST /auth/reset-password` | weak/mismatched 422; valid token 200 `{reset:true}`; reused or bogus token 410 |
| `POST /auth/login` after a reset | old password 422, new password 200 |
| `GET /me` (owner) | membership `club_id:"2"`, `role_key:"owner"`, 16 permissions |
| `GET /player/profile` before setup | 404 "You haven't set up your player profile yet." |
| `PATCH /player/profile` invalid | 422 with all five field errors at once |
| `PATCH /player/profile` | 200, display_name/skill_level/bio/formats/times/visibility read back |
| `GET /player/profile` after save | 200, `home:null`, `location_verified:false` |
| `GET /me` after saving | `has_player_profile:true` |
| `GET /discovery/courts` | 200, 23-field `VenueResult`, `price_from:"350.00"`, `free_slots_today:17`, `today:{06:00,23:00}` |
| `GET /discovery/courts?indoor_outdoor=outdoor` | 1 venue with 2 courts; `max_price=400` → 1 court; `q=austin` → 1; `q=nowhere` → 0; `amenities=Bowling` → 0; `sort=bogus` → 422 |
| `GET /discovery/amenities` | 200, the ten filter chips |
| `GET /courts/1` | 200, `CourtPublic` with venue block, 7 hour rows, price rules, closures |
| `GET /courts/999` | 404 |
| `GET /courts/1/availability?date=2026-11-09` | 200, 31 slots; 17:00 `"900.00"`, 06:00 `"600.00"`; 90-minute slot prices at 1.5× |
| `…/availability` on a closed Sunday | 200, `[]` with "closed on that day" |
| `…/availability` past / beyond window / malformed | 422 each |
| `GET /bookings/quote` | 200; 90 min `"900.00"`; 16:30 for 60 min crosses 17:00 → 2 lines, total `"750.00"`; unaligned/bad duration 422 |
| `POST /bookings` | 201 `BK-…`, `source:"player_app"`, `payment_status:"unpaid"`; stale price 409 `price_changed`; same slot by another player 409 `slot_taken` + 6 alternatives |
| `GET /bookings/:id` | 200 for its player; another account gets 404 |
| `POST /bookings/:id/receipt` | 409 on pay-at-court; `POST …/cancel` 200 with cancellation block, repeat 409 |
| `GET /venues/metro-pickleball-club/booking-day` | 200, 17 rows 06:00–22:00, 4 courts, 4 price; cell flips `booked` ↔ `available` as a booking is made and cancelled |
| `POST /guest/code` | 201 `verification_id`, `expires_at`, `resend_after`; resend inside 60 s 429; bad name/email 422 |
| `POST /guest/bookings` | wrong code 422 with tries left; correct code 201 `source:"guest_web"`, guest name/phone/email, `player:null`; a used code 422 |
| `POST /guest/booking` | code+email 200; wrong email 404 |
| `POST /guest/booking/receipt` | 409 on pay-at-court; a GCash hold accepts a PNG 200 `in_review`; a second receipt 409 |
| `POST /guest/booking/cancel` | 200 `by_player:true` with the reason; repeat 409 |
| Staff approves a guest's receipt | `POST /clubs/2/bookings/:id/receipt/approve` 200 → booking `confirmed` / `paid` |
| `GET /open-play` | 200; the seeded session maps to `published`, organizer `venue:Metro Pickleball Club`, 1 court, fee `"150.00"`, `can_manage:true` for the owner |
| `POST /open-play` | 201 venue session; invalid payload returns 422 with title, ends_at, capacity, fee, member_fee and court_ids; a player hosting as the venue gets 403 |
| `PATCH /open-play/:id` | 200, title/capacity/skill read back; `GET /open-play?scope=hosted` lists it |
| `POST /open-play/:id/join` | 200 `my_registration.fee_due:"200.00"`; duplicate 409; leave 200 then 404; rejoining reuses the same row |
| `POST /open-play/:id/participants` | 201 adding a player; the same player again 422; a player (not host) 403 |
| `POST /open-play/:id/participants/:pid/check-in` | 409 "Check-in opens 2 hours before the start" on an early check-in |
| `POST /open-play/:id/cancel` | no reason 422; with reason 200 `cancelled` + `status_reason`; a non-host 403 |
| Community session | 201 `pending_approval`, hidden from the public list and `scope=hosted`; venue approve → `published` |
| `GET /organizers/venue/2/sessions` | 200, upcoming list |
| `POST /open-play/2/participants/1/payments` | 200 `fee_paid:"200.00"`, `fee_status:"paid"`; overpay 422 "Only ₱50.00 is owed."; nothing owed 409; amount ≤ 0 or a bad method 422; a player 403 |
| `POST /open-play/2/participants/1/refund` | 200 `fee_paid:"150.00"`, `fee_status:"unpaid"` after ₱50 back; over-refund 422 "Only ₱150.00 was collected from this player."; a reason is required; a player 403 |
| `POST /open-play/4/court-fee` | 200 `court_fee_paid:"450.00"`; repeat 409 "The court fee is already paid."; a venue-run session 409; a player 403 |
| `GET /geo/:level` | 17 regions; NCR's only province is Metro Manila, holding its 17 cities; 897 barangays under City of Manila; Cebu City barangays; each `{id,code,name}` with PSGC codes; an unknown level 404; a missing/wrong `parent_id` 422 |
| `PATCH /player/location` | 200 with the full `home` chain (a Manila barangay reads `NCR > Metro Manila > City of Manila`, a Davao one `Davao Region > Davao Del Sur > City of Davao`) and `location_verified:false`; an unknown barangay 422 |
| `GET /player/home` | 200 `greeting_name:"Pete"`, `next_game` the earliest booking (`BK-XIKUPPWS`, `unpaid`), `near:{city:"Quezon City",province:"Metro Manila"}` |
| `GET /discovery/clubs` | 200, the demo community with `member_count`, session counts; `?type=venue` lists Metro Pickleball Club with `court_count:4`; a search with no match 200 `[]` |
| `GET /discovery/clubs/:type/:slug` | community 200 (`status:active`, `me.role:member`, empty plans); venue 200 (4 courts, `me.role:"staff"` for the owner, `null` for a player) |
| `GET /venues/:venue/court-options` | 200 four courts with `available`, `price` and `reason`; a booked slot reads `Taken 09:00–10:00`; end-before-start 422; unknown venue 404 |
| `POST /owner-signup/code` | 201 `verification_id`, email, ten-minute `expires_at`, 60-second `resend_after`; a resend inside 60 s 429; a known email 422 "already has a CourtFlex account" |
| `POST /owner-signup/verify` | wrong code 422 "That code doesn't match. 4 tries left."; the logged code 200 `{verified:true}` |
| `POST /owner-signup` | 201 `{club_id,club_slug,club_name,status:"pending_review"}`; the tenant has a pending profile in City of Manila / Metro Manila with the picked barangay and pin, 1 facility, 2 courts × 7 hours, owner role, a 14-day Starter trial, the code consumed, and the new account signed in (`GET /me` 200) |
| `POST /owner-signup` while signed in | 201; the venue joins the existing player account, 1 indoor court, `+63` phone stored as `0917…`, no code needed |
| `GET /player/clubs` | 200 one `MyClub`: `{club, membership, can_host}` with membership `starts_at` carrying its offset; the community profile's `me.membership` uses the same ISO shape |
| `GET /players?search=Pet` | 200 Pete Player with `home_city:"City of Manila"` and `phone_last4:null`; a one-character search 200 `[]` |
| `GET /admin/dashboard` | 200 counts (venues, clubs, players, bookings/sessions next 7, disputes 0), money strings, trials ending, oldest-first review and recent activity; anonymous 401, a venue owner 403 |
| `GET /admin/venues`, `GET /admin/venues/:id` | 200 row and detail (owner email, plan, 4 courts, pin, court list, decision, history); `?q=owner@…` and `?status=pending_review` filter; a pending sign-up shows its real `submitted_at` |
| `POST /admin/venues/:id/decision` | approving a pending venue 200 → `active`, 14-day trial reset, audit `venue.approve`; a repeat approve 409; a suspend reason under 10 characters 422, then 200 → hidden from discovery and the owner's court write 403 "suspended by CourtFlex"; reactivate 200 restores discovery and clears the reason |
| `GET /admin/clubs`, `GET /admin/clubs/:id`, `POST …/decision` | 200 list/detail; suspend 200 hides the community from a player's directory, reactivate 200 restores it; the decision reason is in the audit-backed `decision` block |
| `GET /admin/users`, `GET /admin/users/:id` | 200 all accounts; `?q=Pet`, `?role=super_admin` and `?status=suspended` filter correctly; detail carries roles, venue roles, player skill/location, club memberships and booking counts |
| `PATCH /admin/users/:id/status` | reason under 10 characters 422; self-suspend and a second suspension 409; suspend 200 → `suspended`, the reason shows at sign-in 403, the old session answers 401, reactivate 200 → `active` and sign-in works again |
| `POST /admin/users/:id/password-reset` | 200 `{sent:true}` and a `user.password_reset_sent` audit entry; a suspended account 409 |
| `GET /admin/plans` | 200 starter/pro with money strings, mapped feature flags and venue counts; bad plan fields 422 |
| `POST /admin/plans` | 201, slug code, null staff limit and feature flags read back |
| `PATCH /admin/plans/:code` | 200, renamed/price/features read back; unknown 404; the last offered plan can't be retired |
| `GET /admin/subscriptions` | 200, trialing demo row with owner, plan, `amount_due` and `trial_days_left` |
| `GET /admin/subscriptions/:id` | 200 by subscription id and by club id; unknown 404 |
| `POST …/extend-trial` | 422 for bad days/reason; 200 moves the trial end by 7 days |
| `POST …/change-plan` | unknown 422, same plan 409, valid 200 and read back; limits enforced, demo plan restored |
| `GET /admin/invoices` | 200, pending→issued, failed→overdue, money strings |
| `POST …/mark-paid` | 422 invalid method; 200 paid with gcash/reference; repeat 409 |
| `POST …/void` | 422 short reason; 200 void and reason read back; repeat 409 |
| `GET /admin/revenue` | 200, mrr/arr, six monthly rows, unpaid/overdue totals |
| `GET /platform/settings` | 200 defaults; saved trials/sign-up state/support contact read back |
| `GET /admin/settings` | 200 the same settings object for the Super Admin |
| `PUT /admin/settings` | 422 for all four bad fields; 200 read back, public route updates, paused sign-up 403 includes the support contact, then restored |
| `GET /admin/announcements` | 200, live first then scheduled, with author and computed status |
| `POST /admin/announcements` | 422 on short title/message; 201 live and scheduled announcements, author stored |
| `PATCH /admin/announcements/:id` | 200 title/message/tone read back and visible publicly; ended 409 |
| `POST …/end` | 200 ended and gone from the public list; repeat 409; scheduled can end early |
| `GET /announcements?for=players\|owners` | 200 live audience matches only; bad audience 422 |
| `GET /advertisements` | 200 showing banners only, in slot order, no scheduling fields |
| `GET /admin/advertisements` | 200 every banner with its status and order; player 403 |
| `POST /admin/advertisements` | 422 without a photo or with a `javascript:` link; 201 live and public |
| `PATCH /admin/advertisements/:id` | 200 paused hides it from the player feed; photo kept when none is sent |
| `DELETE /admin/advertisements/:id` | 200 removed from the desk and the feed |
| `GET /admin/audit-logs` | 200 25-row pages, type filters, summary search, page clamping; owner 403 |
| `GET /tournaments` | 200 array, seeded tournament maps to `registration` with contract defaults; `?status=…` filters |
| `GET /tournaments/austin-open-pickleball-championship-2026` | 200 detail with game rules and draw fields |
| `GET /rankings?type=singles&scope=country` | 200 country board; ranked demo player has a rank and city |
| `GET /rankings?type=doubles&scope=city&area_id=…` | 200 explicit city board; missing sub-area, bad type, global scope and unknown area all 422/422/422/404 |
| `GET /rankings/areas` | 200 city and province areas with their scope; `?scope=all&q=lapu` searches the whole PSGC tree (any barangay, city or province, 25 per level) |
| `GET /tournaments/hosting-options` | 200 owner venue + organizer community host options; a plain player gets `[]` |
| Community-hosted doubles | organizer 201 create, 201 partner entry, 201 second entry, 200 start with both partners named, 200 cancel |
| `GET /clubs/2/tournaments` | 200 venue list; a non-staff player 403 |
| `POST /tournaments` | 422 all field errors; 201 created with court, money string and `registration` status |
| `POST …/:id/register` | anonymous 401; player 201; duplicate 409; withdraw 200; re-register 201; second entry 201 |
| `POST …/:id/start` | player 403; organizer 200 seeds entries and makes a scheduled Final; repeat 409; withdraw after draw 409 |
| `POST …/:id/cancel` | short reason 422; organizer 200 `cancelled`, reason read back, unplayed draw match `voided` |
| `POST /matches` | 201 scheduled match with its scorer and teams; unknown court 422; a plain player must be in the match |
| `GET /matches/:id`, `/events` | 200 public detail and newest-first event history; anonymous viewers get no scoring rights |
| `GET /player/matches`, `/clubs/:club/matches` | 200 player list includes the match; venue list only shows that venue's matches |
| `POST …/start` | scorer 200 `in_progress`; a non-scorer 403; repeat 409 |
| `POST …/score-events` | 200 side-out doubles `0-0-2` and singles replay; a retried `event_uuid` adds nothing; 11-0 ends the game |
| `POST …/undo` | 200 adds an undo event and re-winds the score; no point to undo 409 |
| `POST …/submit-result` | casual 200 `completed` immediately; competitive 200 `awaiting_confirmation`; a non-player organizer's submit makes it official; 409 before a winner |
| `POST …/confirm-result` | the other side 200 `completed` and rated; confirmation stored; repeat 409 |
| `POST …/dispute`, `…/verify` | a player 200 `disputed`; non-player 403; admin 200 verifies; repeat 409 |
| `POST …/scorer`, `…/void` | organizer 200 scorer change (live allowed, after result 409); short void reason 422, 200 void with reason |
| `GET /players/:id/stats` | 200 ratings, totals, form, history, recent matches and ranks; `/players/me/stats` resolves the session |
| `GET /admin/disputes`, `…/resolve`, `/admin/matches/:id/reverse` | open/resolved lists; keep 200 completes and rates; void 200 has no ratings; reverse 200 undoes 4 rating rows and restores games; second reverse 409; non-admin 403 |
| Tournament draw integration | a 4-entry draw makes 2 linked semifinals and a Final; both winners fill the Final; the champion completes the tournament; a voided slot gets a fresh match |
| Round robin and pool knockout | round robin plays all 6 pairs and crowns a leader; 2 pools build a knockout after the pool results and play through to a champion |

Group 21 ran 99 API checks through the lifecycle, disputes, reversal, venue and admin paths and three draw formats, plus 10 confirmation/scorer checks and 15 scoring/ELO parity checks. An intermediate final with one known semifinal winner was wrongly marked as a bye and produced no match; byes are now limited to the opening knockout round, and the final is created when its second side arrives.

Group 22 ran 55 checks through the Vite proxy: venue membership paths 404, community create/edit, plan CRUD and recommendation, free and paid joins, receipt reject/resubmit/confirm, in-person approval and dues, member renew/suspend/reactivate, admin-role guard, leave/rejoin, community and venue ledgers/revenue, and queue fill/finish/move/rest with version changes. Temporary clubs, plans, members, dues, sessions and games were deleted and seeded community fields restored.

Group 23 ran 25 checks through the Vite proxy: anonymous access 401, preference defaults, invalid preference payloads 422, a competitive match submitted to the other side, `result_to_confirm`, mark-one and read-all unread counts, another player's notification 404, confirmation producing the winner's `result_official` with the rating change, saved preferences, and a muted `matches` category suppressing the next result. Two temporary matches and their notifications/preferences were deleted, and both players' `player_statistics` rows were restored.

## Rules for marking a group done

1. Every path in the group answers with the SPA's status code (not 404/500).
2. The body passes the matching schema in `packages/api/src/schemas.ts` — field names, types,
   `money` as `"0.00"` strings, timestamps with an offset.
3. Mutations are checked by reading the value back.
4. Anything not stored by this backend is documented in `FIXED.md` as a default, never faked
   silently.

## Known documented defaults (not invented silently)

- `reservation_id` = the booking id (no separate reservation table here).
- `discount` is always `"0.00"` (no discount column).
- Staff walk-ins still need a player account (422 without one). Guest *booking* has its own flow:
  `bookings.user_id` is nullable and `guest_name/guest_phone/guest_email` hold the details.
- Guest codes are written to `storage/logs/laravel.log` (`MAIL_MAILER=log`): six digits, ten
  minutes, one use, five wrong tries.
- Owner sign-up codes are logged the same way (`MAIL_MAILER=log`): six digits, ten minutes,
  five wrong tries, one use, and a 60-second wait between sends. The owner's email must be
  unused and must match the verified code. A new account is created with `email_verified_at`
  set (the code proved it) and no player profile, so `has_player_profile:false` as in the mock.
- A new venue is created as an active tenant with a `pending_review` venue profile, so players
  cannot find it yet but its owner can open the portal. The contract starts the free trial on
  approval; the backend starts the Starter trial at sign-up (14 days, like
  `DemoSubscriptionSeeder`), and the group 17 approval resets `trial_ends_at` so a venue that
  waited in review still gets the full trial.
- Sign-up accepts 1–10 courts, as the contract states, even though the seeded Starter plan
  reads `max_courts:4`; the plan limit is shown in the subscription entitlements but is not
  enforced at sign-up. Changing a venue's plan enforces the new plan's court and staff limits.
- A venue always gets a `main` facility row because `courts.facility_id` is required; the SPA
  never sees it. `venue_profiles.barangay_id` stores the picked barangay — directory listings
  still show the city/province text.
- Platform settings live in `platform_settings`: `trial_days` (14), `max_player_clubs` (3),
  `venue_signups_open` (true), `support_email` (`support@courtflex.test`) and `support_phone`
  (`0917 555 0100`) until saved. `max_player_clubs` (1–20) is how many clubs one player can be
  in at a time, counting requests still waiting for approval; the join endpoints read it on
  every request, so a change applies immediately and never removes anyone already in a club.
  The trial length applies to new sign-ups and approvals; pausing sign-ups rejects both owner
  sign-up calls with 403, and the saved support contact is used in that refusal and when a
  suspended account tries to sign in.
- Announcements are stored with their audience, tone and start/end times. Status is computed:
  `ended` when `ends_at` is now or past, `scheduled` before `starts_at`, otherwise `live`.
  Editing or ending an already-ended announcement is 409. The audit log pages 25 entries at a
  time and filters billing (`subscription.*`/`invoice.*`), competition and each target type.
- Advertisements are the paid banners on the player home carousel, configured from the Super
  Admin's **Advertisements** page (its own tab beside Announcements): photo (upload or hosted
  link), headline, supporting line, advertiser, button label and link, plus a slot order and a
  start/end window. `GET /advertisements` is public and returns only what is showing — active,
  started and not ended — in slot order, capped at 10, without scheduling fields. Uploads use the
  same disk as court photos (`/storage/advertisements/…`); replacing one deletes the old file, and
  deleting a banner deletes its photo. Every change is audited as an `advertisement` entry. Three
  sample banners ship with the seeder (Wikimedia photos, replaced from the desk), so the carousel
  has something to show before a real advertiser books it.
- Admin billing uses null court/staff plan limits for "no limit". Invoices have real
  `due_at`, `payment_method`, `payment_reference` and `void_reason` columns; rows created
  before the migration use their issue date as the due date. `pending`/`failed` invoice
  statuses read as `issued`/`overdue`, and older feature-slug lists map to the three plan
  booleans (`analytics` means advanced reports). Plans edited in the portal are monthly.
- Global `GET /players` returns `phone_last4:null`, matching the mock; the venue-scoped
  `GET /clubs/:club/players` is the search that shows the last four digits.
- Tournament host can be a venue tenant or a community club; `venue_id` is always the tenant
  where play happens, while `host_type`/`host_id` record who runs it. Legacy and seeded rows
  fall back to `tenant_id` for the host and venue, `max_teams` (at least 8) for capacity, all
  of the venue's courts for `court_ids`, and 11 / win-by-2 / best-of-1 / side-out for the game
  rules. The entry fee is collected at the venue; there is no tournament payment ledger.
- Draws live in `tournament_matches`: single elimination, round robin and pool play. Start seeds
  by rating, creates byes and advances them. Played results link each slot to an ordinary
  `matches` row and advance the winner; a later-round slot waiting for its second feeder is not
  a bye, so the Final is created when both semifinal winners arrive. A pool-knockout bracket is
  built after all pool results are official, once the top two of each pool are known. Round-robin
  and pool tables only count matches with `winner_id` set.
- Match score events are immutable rows; undo is another event. A competitive or tournament
  result rates only once it is confirmed or verified (or after 48 hours without a dispute), while
  a casual result completes immediately and never changes ratings. The Super Admin's reversal
  adds compensating rating rows and marks the match voided instead of deleting history.
- Rankings use the player's saved home chain in `geo_locations`. `location_verified` is **not**
  enforced because there is no verification endpoint yet, so an unverified saved home still
  lists. Country defaults to `ph`; boards include profiles with `matches_played > 0`, and a
  `private` profile is hidden.
- `player_statistics.singles_rating` and `doubles_rating` are real columns, backfilled from
  `current_rating` for existing rows; per-format games, wins and losses update only when a rated
  result becomes official. Casual results count in the overall totals but not in rating records.
  `movement` is `null` because there are no weekly rating snapshots yet.
- The Super Admin is the backend `system_admin` role in the `platform-admin` tenant; `/me`
  reports it as `global_roles:["super_admin"]`. That tenant is left out of admin venue lists,
  counts and revenue.
- A venue's admin status comes from `venue_profiles.status` (falling back to the tenant status);
  a club's comes from `clubs.status`. `venue_profiles.submitted_at`, set at owner sign-up, is
  the real submission time; venues that predate sign-up read `null`.
- A suspension is a `user_suspensions` row with no `lifted_at`. It sets
  `users.account_status=suspended`, deletes the account's sessions and API tokens, and blocks
  sign-in with the reason. Reactivation lifts the row (the history stays) and restores access.
- Venue and club decisions are audited; a declined or suspended club's reason lives in that
  audit entry because the `clubs` table has no `status_reason` column. Venue reasons are also
  stored on the venue profile, which is what the owner's club page reads.
- Admin revenue is monthly recurring revenue from **active** subscriptions only, invoices paid
  this month (Asia/Manila), invoices still pending/failed, and booking payments marked
  verified/paid this month less completed refunds. The demo venue is on a trial, so its MRR is
  `"0.00"`.
- `counts.disputes` counts matches currently in `disputed`; community `plans` count is not part
  of the admin dashboard contract. User search returns the whole matching list; the SPA does not
  paginate it.
- An account with no verified email reads `status:"unverified"` in the admin list; verified and
  active reads `"active"`.
- Guest booking is per venue (`allow_guest_booking`); the demo venue has it on and demo GCash/Maya
  wallet details.
- "Find my booking" locks one booking code after ten wrong emails for fifteen minutes
  (cache-backed).
- Open-play `status` follows the clock like the mocks: a stored `published` session reads
  `live` from `starts_at` and `completed` from `ends_at`. `pending_approval`, `cancelled` and
  `rejected` are never re-derived. The stored row still says `published`; only the API's
  effective status changes, so no scheduled job is needed.
- Open-play sessions do **not** yet reserve their courts in availability: a session and a court
  booking can overlap until the queue/fee slice adds the reservation link.
- Open-play fees use their own ledger (`open_play_fee_payments`, `open_play_fee_refunds`), not the
  booking `payments`/`refunds` tables: a payment settles against the participant's `fee_due`, a
  refund is taken from the newest payment that still has money left and must carry a reason, and
  `fee_paid`/`fee_status` are computed from that ledger. A community session's `court_fee` comes
  from the court price rules at save time; a venue-run session's court fee is `"0.00"`. Accepted
  methods: `cash`, `gcash_at_venue`, `maya_at_venue`, `card_at_venue`, `other`.
- A participant with no `player_profiles` row reads `skill_level:"intermediate"`; legacy sessions
  with no host show `{id:"0",name:"Host"}`.
- A court with no stored hours reads as 06:00–22:00 for that weekday.
- Club `settings` defaults come from `Contract::defaultSettings()`.
- Verification codes and reset links are written to `storage/logs/laravel.log`: `MAIL_MAILER=log`,
  so no mail actually leaves the machine until a transport is configured.
- A player counts as onboarded once a `player_profiles` row exists. `home` is the chain of their
  saved `barangay_id` in `geo_locations`, which holds the whole country from the PSGC API: 17
  regions, 81 provinces plus Metro Manila, 1,632 cities/municipalities and 41,964 barangays. A
  player with no barangay reads `home:null`, and a new barangay resets `location_verified` to
  false.
- Community profiles read `plans` from `club_membership_plans` (active plans for players, all
  plans for managers), and the viewer's own `me.membership` from `club_members`. New community
  profile columns still default to empty strings and `join_policy:"open"`.
- A free plan with `join_policy:"open"` activates immediately. A paid plan waits for an admin:
  GCash/Maya joins upload a receipt and wait for confirm/reject; in-person joins wait for approval
  and may carry dues afterwards. Membership dues are in `club_membership_payments`, member history
  in `club_member_events`, and plan edits do not rewrite an existing member's period.
- The live queue persists waiting order/resting in `open_play_participants`, active and finished
  games in `open_play_queue_games`, and increments `open_play_sessions.queue_version` on every
  change. Check-in puts a player at the back of the line. Queue games carry `match:null` because
  the contract does not require a linked scored match.
- In-app notifications live in `app_notifications` with UUIDs and preferences in
  `notification_preferences`. Missing preference rows read as the mock's defaults (bookings email
  on, everything else email off; all in-app on). Only accounts with a `player_profiles` row receive
  notifications, and the list is the newest 100 with the unread count for that page. Email is a
  stored preference only: no transport sends it. The inbox starts empty for seeded accounts
  because the mock's three demo rows are not backed by real events.
- Notification rows are created by result submission, official results, disputes, Super Admin
  dispute decisions, booking receipt approval/rejection, waitlist promotion, membership activation,
  tournament draws and newly ready tournament matches. A category switched off in-app suppresses
  new rows for that user.
- Organizer payments combine booking payments (venues), open-play session fees, court fees for
  community sessions at that venue, and community membership dues. Refunds reduce revenue without
  hiding the original ledger entry.
- `/me` memberships come from `tenant_users` (venue staff), not `club_members` (community groups).
  Permissions are the SPA's list for the role; enforcement stays server-side.
- A password reset signs the current session out — Laravel's `AuthenticateSession` would otherwise
  return 401 on the next call before any route runs.
