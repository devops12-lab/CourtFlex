# CourtFlex audit: summary and roadmap

December 29, 2026. Read-only audit of `pickleball-booking-app` (commit `6edb2a3`) and `CourtFlex` (commit `acd0d08`), both with the uncommitted Open Play hosting work. The audit itself changed no application code. **Batches 1 to 6 are now done**; see the [test results](15-regression-test-results.md) and [speed results](13-performance-results.md). Nothing is deployed.

## Verdict

The base is sound: accounts could not reach other people's venues, bookings or sessions, and all 129 pages opened without a crash or console error. It found two crashes and one staff permission gap, all fixed in batch 1. The biggest speed gain was a small fix: signed-in pages loaded everything three times.

## Findings

| ID | Priority | Finding | Evidence | Fix size |
|---|---|---|---|---|
| A-01 (fixed) | **P0** | A venue owner who mistypes a payment detail when changing plan, renewing or paying an invoice gets a server error instead of "fix this field" | `Compat/SubscriptionController` calls `validationError()` six times; the method doesn't exist | Small |
| A-02 (fixed) | **P0** | Any staff account, even a scorer, can cancel bookings and check guests in through the older `/staff/*` API. Status changes and walk-ins have no job check either | Probe: scorer got 200 on cancel and check-in. The newer routes refuse scorers | Small |
| A-03 (fixed) | P1 | Creating a legal document in the admin with a missing field gives a server error | Same missing method in `Compat/AdminLegalController`, three places. Probe: 500 | Small |
| A-04 (fixed) | P1 | Signed-in pages request everything three times: 38 calls on the player home, 35 on the owner's Today page | `sync-engine.ts:429` reloads all data after every sync, even when nothing changed | Small |
| A-05 (fixed) | P1 | The public booking page runs 199 database queries for a venue with two courts, and grows with courts and hours | `BookingAvailabilityService` checks each half hour separately | Medium |
| A-06 (fixed) | P1 | Public tournament data includes the venue's business email and phone. For owners who registered directly, that is their sign-in email | `TournamentResource` includes the admin's `TenantResource`. The apps don't use this route | Small |
| A-07 (fixed on player, session and match pages) | P1 | Addresses show database numbers: `/sessions/1`, `/courts/1`, `/matches/1`, `/players/3`, `/bookings/4` | 347 of 673 API routes take a number. Access is still checked, so this is exposure, not a hole | Large |
| A-08 (fixed) | P1 | The owner and staff portals download as one 462 kB file before anything shows; admin is 324 kB | No lazy-loaded pages in the portal. The player app already does this | Medium |
| A-09 (fixed) | P1 | Every guest page with the site header, except the landing page, scrolls sideways at 1024 px (iPad landscape) | 34 px too wide, 24 pages | Small |
| A-10 (fixed) | P1 | Signed-out visitors who open a wrong address are sent to Sign in instead of "Page not found" | `/no-such-page` opens `/login` | Small |
| A-11 | P1 | No automated checks run when code is pushed | Neither repository has CI workflows | Needs decision |
| A-12 (fixed) | P2 | The footer jumps while venue and feed pages load | Layout shift 0.32 and 0.20; the target is 0.10 | Small |
| A-13 (fixed) | P2 | Small label text is too faint | Contrast fails on 96 of 129 pages, mostly one style: `text-line-dim/65` | Small |
| A-14 (fixed) | P2 | Lists of details are marked up in a way screen readers can't pair | 12 and 9 pages | Small |
| A-15 (fixed) | P2 | Search engines can't discover venues, sessions or tournaments from the sitemap, and shared links show a generic preview | The sitemap is a fixed file; page details are added by JavaScript | Medium |
| A-16 (fixed) | P2 | "Final report" pages are open to search engines even when there is no report | `/sessions/1/report`, `/tournaments/dink-cup/report` | Small |
| A-17 (fixed, except the dashboard's first open) | P2 | More pages with repeated queries: umpire list (111), host dashboard (176, and it writes while loading), session lists (53) | See [11](11-database-index-audit.md) | Medium |
| A-18 (fixed) | P2 | Sideways scroll at 320 px on the player home and the owner's Staff page; 12 controls under 24 px on Notifications | Browser pass | Small |
| A-21 | P2 | An organizer-only account that opens Matches in the player app gets "Your account doesn't have access to this area" | The menu shows the link, but `/player/matches` is for player accounts. Found during batch 3, not changed | Decision |
| A-19 | P3 | Six community feed tests fail | They expect the feed before commit `6edb2a3` made it show only advertisements | Decision |
| A-20 (fixed) | P3 | An admin asking for a sysadmin record that doesn't exist gets "not found" instead of "no access" | Three routes. No data is shown | Small |

Fixed during the previous task: joining a session while the database was busy showed the raw SQL error to the player.

## Roadmap

Each batch is small, reversible and tested before the next one starts.

| Batch | Contents | Database change |
|---|---|---|
| 1. Crashes and access (done) | A-01, A-02, A-03, A-06, A-20 | None |
| 2. Speed, quick wins (done) | A-04, A-05, A-12 | None |
| 3. Pages and layout (done) | A-09, A-10, A-13, A-14, A-16, A-18 | None |
| 4. Portal loading and repeated queries (done) | A-08, A-17 | None |
| 5. Search and sharing (done) | A-15 | None |
| 6. Public addresses (done) | A-07, see [06](06-public-identifier-migration.md) | New columns. Running it needs approval |

The batches change no business rules and add no packages.

## Decisions needed later

- **A-07:** when to run the two migrations. New bookings, accounts and matches fail on the new code until they have run.
- **A-11:** where checks should run (GitHub Actions or somewhere else), and who pays for it.
- **A-21:** should organizers have their own match list, or should the link be hidden for them?
- **Light theme button green:** see [08](08-responsive-audit.md).
- **A-19:** was hiding ordinary posts from the feed intended? If so, the six tests should be updated.

## What this audit could not confirm

See [03](03-playwright-audit.md) for the full list. Most important: nothing was tested on production, on MySQL, in Firefox or Safari, or on real devices.
