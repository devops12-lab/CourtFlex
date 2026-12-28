# CourtFlex production enhancement: Phase 1 audit and plan

**Date:** 23 December 2026 · **Status:** plan approved; Phase 2A finished and tested locally, not deployed. See the Phase 2A report at the end. Sections 1 to 12 describe the system as it was before Phase 2A.

**Repositories:** `CourtFlex` (frontend) and `pickleball-booking-app` (Laravel API), audited as they stand on disk, including uncommitted work.

**How sure each finding is**

- **Tested**: reproduced by running the real code on an in-memory database.
- **Read**: found by reading the code. It gets a failing test before it is fixed.

---

## Summary

CourtFlex already has most of the structure the brief asks for: state machines, linked brackets, court-level umpires, fee records and an offline queue. The main problem is that several paths write the same data under different rules. The worst effects are:

1. **Results can become wrong.** A finished result can be replaced without review. In a playoff this can put a different team into a final that was already played.
2. **Double elimination stalls** with 5, 6 or 7 teams.
3. **Offline scoring loses data.** Only the first of several queued points is applied, and an offline result loses its winner. The production build has offline sync switched on.
4. **Money can go to the wrong party.** If an organizer has no payment channel, players are shown the venue's.
5. **Courts can be double-booked.** A published session does not stop someone booking the same court and time.

Recommended next step: a small **Phase 2A** that fixes data and money integrity before any new workflow is built.

---

## 1. Current architecture

| Area | What exists |
|---|---|
| Backend | Laravel 13, PHP 8.5, Sanctum, about 105 tables. `Support/Compat` serves the app's API contract; `Services/OpenPlay` holds the newer open-play logic |
| Frontend | React 19, Vite, TanStack Query, zod. Apps: `player` (PWA), `portal`, `admin`. Shared packages: `api`, `features`, `ui`, `mocks` |
| Roles | Player, organizer, staff (manager, front desk, scorer), owner, admin, sysadmin. Venue scope comes from `X-Tenant-ID` |
| Live updates | Polling every 1 to 30 seconds. Eight broadcast events exist, but no websocket server or client is installed |
| Offline | IndexedDB queue sent to `/sync/push`; the service worker never caches API responses |
| Feature flags | Sync and brackets default to off in `.env.example`. `CourtFlex/.env.production` turns offline sync **on** |

## 2. Current workflows

**Open play:** create → publish → register → check in → start → matches generated → called → on court → scored → host records → stats, court release, next match → optional playoffs.

**Tournament:** create → venue approval if required → entries and payment → start (draw built) → matches scored → draw advances → complete.

There are parallel paths for the same job:

| Job | Paths today | Keep as the authority |
|---|---|---|
| Open-play result | v2 `complete`, umpire submit, bracket `/result`, legacy queue `finish`, offline sync | v2 lifecycle plus `PostMatchProcessor` |
| Tournament result | `MatchEngine` + `TournamentDraw`, `TournamentBracketService`, organizer `/results`, offline sync | `MatchEngine` + `TournamentDraw` |
| Join open play | Compat `join` (checks payment and suspension), v2 `register` (does not), offline sync | One shared registration service |
| Create session | Compat, v2, offline sync | One shared creation service |

---

## 3. Bugs and inconsistencies

### P0: critical

| ID | Finding | Evidence |
|---|---|---|
| B1 | **A finished result can be replaced.** Recording a completed match again returned success and changed 11-5 to 3-11, with no correction step. | Tested |
| B2 | **Playoff replacement corrupts the bracket.** After the final was complete, re-recording a semifinal swapped a different team into the finished final. The final kept its old score. | Tested |
| B3 | **Double elimination stalls** with 5, 6 or 7 teams; 4 and 8 finish. Byes produce no loser, so lower-bracket matches wait for a team that never comes. | Tested |
| B4 | **Umpire and host disagreement is hidden.** Host recorded 11-5, then the umpire submitted the opposite winner. Both were accepted, the two records now disagree, and the host got no notice. | Tested |
| B5 | **Offline points are lost to conflicts.** Of three queued points, one was applied and two became conflicts, because every queued point carries version 1. | Tested |
| B6 | **An offline result loses its winner.** The server marks it applied, but saves no winner or score, and the open-play match stays in progress. | Tested |
| B7 | **Courts can be double-booked.** Availability ignores open-play sessions and tournaments. | Tested for sessions; read for tournaments |
| B8 | **Tournament corrections do not repair later rounds** that were already played (bracket service). | Read |
| B9 | **Offline match actions skip the domain rules.** Completing a match by sync does not release the court or update stats and brackets. | Read |
| B10 | **Tournament sync checks a `created_by` column that does not exist.** Some organizers are probably refused. | Missing column tested; effect read |

### P1: major

| ID | Finding | Evidence |
|---|---|---|
| B11 | "Assign court" always fails with a server error; the allocation rules forbid that step. No button in the current apps was found calling it. | Tested |
| B12 | Invalid actions, such as pausing a completed session, return a server error instead of an explanation. With debug on, the text shows internal class names. | Tested |
| B13 | If playoff advancement fails, the host still sees "Match result recorded." The error appears only in an `errors` field. Recording again does repair it. | Tested |
| B14 | Completing or cancelling a session leaves its matches and courts active. | Read |
| B15 | Voiding a playoff match does not repair the bracket. One path also writes `void` where the rest of the code uses `voided`. | Read |
| B16 | "Update anyway" in the PWA update prompt runs the same blocked check again, so it cannot update while changes are waiting. | Read |
| B17 | The offline banner promises automatic sync, but the scoreboard stops accepting points while offline. | Read |
| B18 | After an offline match action, the host sees normal success text such as "Result recorded", although it is only queued. | Read |
| B19 | Opening the host dashboard can itself create matches. | Read |
| B20 | A third-place match that finishes last can be logged as the championship. The podium itself is correct. | Read |

## 4. Missing functionality

| ID | Priority | Gap | What exists to build on |
|---|---|---|---|
| M1 | P0 | Organizer must hold a valid booking before hosting | Bookings and availability service; no link column |
| M2 | P0 | Umpire assignment history, overlap prevention, tournament umpires | Court-level scorer already persists between matches |
| M3 | P0 | Umpire notices for upcoming, moved, replaced, corrected, completed | In-app notifications; only assignment and match start are sent |
| M4 | P0 | Tournament entry-fee ledger and refunds | Payment status on the entry row only |
| M5 | P0 | Under-review state and correction requests | `awaiting_confirmation`, `match_result_audits` |
| M6 | P1 | Player notices when called; host notice when a score arrives | Broadcast events that currently reach no one |
| M7 | P1 | Notification de-duplication and push | No unique key; push was deliberately deferred |
| M8 | P1 | Stale and reconnecting signs, and avatars, on public live boards | The public board needs no login, but sends names only |
| M9 | P1 | Same ranking rule on public and signed-in boards | `LeaderboardService` is deterministic; the public board sorts by wins only |
| M10 | P2 | Home, Find Courts and Community Feed in the main navigation | Landing page and most routes exist |
| M11 | P2 | Community feed | Nothing found; announcements and advertisements exist separately |

## 5. Security and financial risks

| ID | Priority | Risk | Evidence |
|---|---|---|---|
| S1 | P0 | **A removed umpire can still score** and submit the result of the current match. | Tested |
| S2 | P0 | **Any active venue staff member can control an outside organizer's tournament draw**, whatever their staff role. | Tested |
| S3 | P0 | **Fees can be sent to the venue** when the organizer has no payment channel. | Tested |
| S4 | P0 | **Unconfirmed money counts as income.** One pending, one rejected and one confirmed payment of ₱100 showed ₱300. | Tested |
| S5 | P0 | Offline sync lets players in a match, or any venue member, score it, and lets organizers create sessions for hosts they may not represent. | Read |
| S6 | P0 | Joining by sync or the v2 route skips checks made by the normal join: sync skips fee, deadline and members-only; v2 skips payment and suspension. | Read |
| S7 | P0 | Fee recording, refunds and tournament entry have no locks, so double taps can duplicate them. | Read |
| S8 | P0 | Tournament entry approval and court-fee checks do not require an active membership or a suitable role. | Read |
| S9 | P1 | Personal organizers cannot open their own revenue page (404). | Read |
| S10 | P1 | Any session manager can search all users by name or email when choosing a scorer. | Read |
| S11 | P1 | Uploaded payment proofs are stored on a public disk under random names; others are stored inside database rows. | Read |

---

## 6. Database changes required

All changes add to the schema. No column or table is dropped.

| Change | Purpose | Phase |
|---|---|---|
| `match_result_submissions`: match, submitter, role, score, winner, status, reviewer | Keep conflicting scores side by side | 2 |
| `finalized_at`, `finalized_by`, `review_status` on open-play and tournament matches | Lock finished results | 2 |
| `umpire_assignments`: event type and id, court, umpire, `assigned_by`, start, end, status, end reason | History for sessions and tournaments | 3 |
| `dedupe_key` (nullable, unique per user) on `app_notifications` | Stop repeated notices | 3 |
| `event_court_reservations`: event type and id, court, booking (nullable), start, end, status | Link events to bookings and block double-booking | 4 |
| `event_payments` and refunds for tournaments, with payer, beneficiary, recorder, amount, status | Tournament ledger | 4 |
| `beneficiary_type`, `beneficiary_id`, `idempotency_key` on `open_play_fee_payments` | Clear ownership, no duplicates | 4 |
| Feed tables | Community feed | 9 |

**Existing data:** backfills run in batches and can be repeated. Events already created keep working without a booking link. Old rows with an unclear beneficiary are listed for review, not guessed.

**Status names:** keep the stored values. `Queued` maps to `generated`/`called`, `Waiting for Assignment` to a match without a court, and `Finalized` to `completed` with `finalized_at`. Only "registration closed" and "under review" are new.

## 7. Backend files to modify

| Phase | Files |
|---|---|
| 2 | `Services/OpenPlay/{MatchLifecycleManager,PostMatchProcessor,PlayoffBracketEngine,SessionManager,CourtAllocator}`, `Support/Compat/{MatchEngine,TournamentDraw}`, `Services/Brackets/*`, `Services/Sync/SyncPushService`, `OpenPlaySessionController`, `Compat/MatchController`, `bootstrap/app.php` |
| 3 | `OpenPlaySessionController`, `Compat/{MatchController,TournamentController}`, `Support/Compat/NotificationService`, `QueuedMatchPromoter` |
| 4 | `BookingAvailabilityService`, `Compat/{OpenPlayController,TournamentController,PlayerBookingController,BookingController,OrganizerMoneyController}`, `Support/Compat/{Contract,CompetitionView,OrganizerLedgerView}`, `SyncPushService`, policies |
| 5 to 9 | `Support/OpenPlay/PublicBoardView`, `LeaderboardService`, new feed controller, models and policies |

## 8. Frontend files to modify

| Phase | Files |
|---|---|
| 2 | `packages/api/src/{match-hooks,open-play-hooks,open-play-schemas,bracket-hooks}`, `offline/{module-actions,sync-engine}`, `features/{LiveCourtGrid,UpNextPanel,PlayoffBracketPanel}`, `MatchPage`, `pwa.tsx` |
| 3 | `features/{LiveCourtGrid,NotificationInbox,CourtScorerRedirect}`, player notifications, new umpire page |
| 4 | `features/{SessionForm,LedgerPanel,FeeForm}`, `NewTournamentPage`, `OrganizerPaymentsPage` |
| 5 to 9 | `PublicLiveBoardPage`, public bracket pages, `ui/States`, `LandingPage`, new feed pages |

Each contract change also updates `packages/mocks`, so tests keep matching the real API.

## 9. API changes

| Endpoint | Change |
|---|---|
| `POST /open-play/{session}/matches/{match}/complete` | Repeating the same result is harmless; a different result on a finished match returns 409 |
| `POST …/matches/{match}/corrections` and `…/review` | New: request, approve or reject a correction |
| `POST /matches/{match}/submit-result` | A conflicting score is stored for review |
| `PATCH …/courts/{court}/scorer` | Removing an umpire ends their access at once; replacement is recorded |
| `POST /sync/push` | Uses the same services as online actions; ordered points no longer conflict with each other |
| Session and tournament create or update | Accept `booking_ids`; return `booking_required` with the booking link |
| `GET /organizers/me/eligible-bookings` | New |
| `GET /umpire/assignments` | New |
| Tournament payments and refunds | New, scoped to the event host |
| Organizer ledger | Confirmed money only; pending shown separately; personal hosts supported |

Existing fields stay. New response fields are optional until both sides are released.

## 10. Dependencies and phase order

1. **2A Integrity fixes:** B1 to B10, S1 to S8. No new screens. For S3, hide venue channels for outside organizers.
2. **2B Workflow:** lifecycle closing, corrections, one queue-and-advance path. Needs 2A.
3. **3 Umpires and notifications.** Needs 2B, because notices follow match states.
4. **4 Bookings and payments.** The reservation table comes first; the organizer booking rule depends on it.
5. **5 Public boards, 6 mobile, 7 messages.** Can overlap once contracts are stable.
6. **8 Landing page, then 9 community feed.**
7. **10 Release gate:** scenarios A to F and a security pass. Tests are also added in every phase.

No new package is needed for phases 2 to 4. Websockets and web push would each need one, and your approval.

## 11. Testing strategy

**Baseline before any change**

| Check | Result |
|---|---|
| Frontend type check | Pass |
| Frontend unit tests | 229 of 233 pass. 4 fail in `portal`: 3 owner sign-up, 1 check-in window |
| Frontend lint | 4 errors, 6 warnings |
| Backend tests | 919 of 929 pass, 9 fail, 1 skipped. The 7 files with failures fail the same way when run alone |
| Playwright (browser) tests | Not run in this phase |

At least one backend failure is random: `TournamentFactory` sometimes leaves out a required fee or team limit. Phase 2A starts by separating outdated tests from real defects.

**For each fix**

1. Turn the finding into a failing Pest test, then fix it.
2. Run brackets of 2 to 32 teams, odd counts included, to completion.
3. Send every result twice, and from two users at once. Lock behaviour needs a MySQL run, since SQLite cannot prove it.
4. Test each role against its own event, another host's event and another venue.
5. Push the same offline queue twice and confirm nothing is lost or repeated.
6. Cover scenarios A to F in Playwright at 320, 375, 768 and 1280 pixels.

## 12. Backward compatibility

- Keep existing URLs, stored statuses and response fields.
- Accept offline changes queued by older app versions; convert them on the server.
- Sessions without playoffs, casual matches and manual scorer tags keep working.
- Existing events are exempt from the new booking rule.
- New behaviour that could interrupt hosts goes behind the existing feature-flag pattern.
- Your uncommitted work in both repositories stays untouched and should be committed before Phase 2A.

---

## Decisions needed

Approving the plan accepts the recommended answers unless you change them.

| # | Question | Recommendation |
|---|---|---|
| 1 | What happens when an organizer has no payment channel? | Cash only until they add one. Never show the venue's channel |
| 2 | What can venue staff do in an outside organizer's event? | View it and manage the court. No scoring, draw or fee control unless the organizer assigns them |
| 3 | What about offline scoring until it is fixed? | Keep offline viewing, but switch off offline scoring and results in the first release |
| 4 | What makes an organizer booking valid? | Confirmed, owned by the organizer, covering all courts and hours; several bookings may be combined. Must be paid unless the venue accepts payment on site |
| 5 | Which tournament engine stays? | `MatchEngine` with `TournamentDraw`. The bracket API stays as a wrapper around it |
| 6 | Add websockets now? | No. Keep polling through Phase 4 and decide in Phase 5 |

## Limits of this audit

- Every role's screens were not checked in a browser, so mobile layout and accessibility findings belong to Phase 6.
- Concurrency risks were read, not load-tested.
- The live production configuration and data were not inspected.

## Phase 1 checklist

- [x] Both repositories reviewed before code changes
- [x] Workflows, bugs, gaps and risks listed by priority
- [x] Database, API and file changes identified
- [x] Baseline tests recorded
- [x] Testing and compatibility plan written
- [x] Plan approved by the owner

**Recommended next phase:** 2A, integrity fixes.

---

# Phase 2A report: integrity fixes

**Date:** 23 December 2026 · **Scope:** findings B1 to B10 and S1 to S8, plus B11, B12, B15, B16, B17 and B18.

## What changed

| Area | Findings | Now |
|---|---|---|
| Results | B1, B2, B4 | A finished result can't be replaced. Sending the same result again is harmless. A different one is kept, and the host is told. |
| Brackets | B3, B8, B15 | Double elimination finishes with any team count tested, byes included. A correction that would break a later, already played round is refused. |
| Access | S1, S2, S8 | A removed umpire can't score. Venue staff can't run an outside organizer's draw. Court fees need active front desk staff or above; approving sessions needs an owner or manager. |
| Courts | B7 | Bookings, open play and venue tournaments block each other, and show on the calendar. |
| Money | S3, S4, S7 | An organizer without a payment channel takes cash only. Only confirmed payments count. Double taps create one payment or entry. |
| Joining | S6 | Suspended members are refused on both join addresses. A player who left can register again. |
| Offline sync | B5, B6, B9, B10, S5 | Queued changes run through the same code as online ones, so the same rules apply. Changes queued by older app versions are still accepted. |
| App | B16, B17, B18 | Scores, results and court calls need a connection and say so. Offline viewing stays. "Update anyway" now updates. |
| Errors | B11, B12 | Assigning a court works. Steps that are no longer possible get a plain explanation. |

**Database:** one new table, `match_result_submissions`. No existing table or record changes.

**API:** no address was added or removed. New refusals: `409` for a different result on a finished match or a court already taken, `422` on `court_ids` for tournaments, `403` for the access rules above. Tournaments accept an optional `ends_at`.

## Tests

| Check | Before | After |
|---|---|---|
| Backend tests | 919 of 929 passed, 9 failed, 1 skipped | 1,020 of 1,030 passed, the same 9 failed, 1 skipped |
| Frontend unit tests | 229 of 233 passed | 234 of 238 passed, the same 4 failed |
| Type check | Passed | Passed |
| Lint | 4 errors, 6 warnings | 4 errors, 6 warnings |

The scoring screen was also checked in Chrome against a throwaway database: scoring, going offline, reconnecting and submitting.

**Not verified:** the Playwright suite. The apps no longer have the mock mode it depends on, so its sign-ins fail.

## Remaining issues

- Conflicting scores are stored and the host is notified, but there is no review screen yet (2B).
- Cancelling a playoff match leaves later matches waiting (2B).
- The open play bracket result address does not run the full after-match steps (2B).
- A rated tournament result can't be corrected through the bracket once ratings are applied (2B).
- An outside organizer's tournament holds no court unless the court is booked (Phase 4).
- Joining through `/register` without choosing a payment method is recorded as unpaid cash (Phase 4).
- Opening the rankings page twice at the same moment can fail for a new player: `RankingSnapshotService` saves the same row twice. Seen once locally.

## Checklist

- [x] Every finding in scope fixed, with tests for the critical ones
- [x] No existing records changed
- [x] No new test failures
- [ ] Migration run on the development database
- [ ] Playwright suite working again
- [ ] Reviewed by the owner

**Recommended next phase:** 2B, match workflow and result corrections.

---

# Phase 2B report: match workflow and result corrections

**Date:** 23 December 2026 · **Scope:** findings B13, B14, B19 and B20, plus the 2B items left open by Phase 2A.

## What changed

| Area | Now |
|---|---|
| Finishing a match | The bracket result address uses the same steps as the live console: it frees the court, puts players back in line and moves the bracket on. |
| Wrong scores | A player or the umpire can report a wrong score. The recorded result stays until the host accepts or turns down the report. |
| Corrections | The host can correct a score or winner, also after the session ended. Standings, player records and the bracket follow, and each change is logged. |
| Correction limits | Refused when the playoffs already use the standings, when a later playoff match has started, or when the session was cancelled. |
| Playoff matches | They can't be cancelled. The host picks who goes through, recorded as a walkover (W/O) that doesn't count in player records. |
| Ending a session (B14) | Refused while a match still needs a result. Matches that never started are cancelled and courts are freed. Cancelling a session closes all its matches. |
| Messages (B13) | Problems after a saved result are explained in plain words. Technical details stay in the logs. |
| Champion log (B20) | The final decides the champion, even when the third-place match finishes last. |
| Opening the console (B19) | Kept as it was: opening it also fills free courts, which is how courts refill after players rest. |

**Database:** no new migration. `match_result_submissions` (Phase 2A) gains two status values, `approved` and `rejected`.

**API, added under `/open-play/{session}/matches/{match}`:**

- `POST /corrections`: host only
- `POST /correction-requests`: players of the match and its scorer
- `POST /submissions/{submission}/review`: host only

**API, changed:** `/complete` accepts `walkover` with `winner_side`. Cancelling a playoff match, or ending a session with open results, returns `409`. The dashboard adds `result_reviews` and lists 20 recent matches instead of 5. Match details add `report`.

## Main files

- **Backend:** `MatchResultCorrector` (new), `MatchLifecycleManager`, `PostMatchProcessor`, `PlayoffBracketEngine`, `SessionManager`, `OpenPlayBracketService`, `OpenPlaySessionController`, `OpenPlaySessionPolicy`, `DashboardView`, `MatchView`, `routes/api/v1/open-play.php`
- **Frontend:** `ResultReviews.tsx` (new), `LiveDashboard.tsx`, `LiveCourtGrid.tsx`, `UpNextPanel.tsx`, both `MatchPage.tsx` files, and the match and open play hooks, types and schemas in `packages/api`
- **Tests:** `ResultCorrectionTest.php`, `SessionClosingTest.php`, `result-review-rules.test.ts` (all new)

## Tests

| Check | After 2A | After 2B |
|---|---|---|
| Backend tests | 1,020 of 1,030 passed, 9 failed, 1 skipped | 1,058 of 1,068 passed, the same 9 failed, 1 skipped |
| Frontend unit tests | 234 of 238 passed | 248 of 252 passed, the same 4 failed |
| Type check | Passed | Passed |
| Lint | 4 errors, 6 warnings | 4 errors, 6 warnings |

Reporting, approving, correcting and a walkover were also checked in Chrome at 390px, against a throwaway database.

**Not verified:** the Playwright suite, for the same reason as in Phase 2A.

## Remaining issues

- A rated tournament winner still can't be corrected once ratings are applied. The rating history allows one entry per player and match, so this needs a database change.
- Players can't report a wrong score for a match that was scored by hand, because it has no match page. The host can still correct it.
- When the host types in the result of a live-scored match, the match page shows 0-0 above the correct final score.
- A result already sent to DUPR is not sent again after a correction. DUPR is off by default.
- The older queue board (`/queue/finish`) keeps its own games without scores, so it is not part of this flow.
- Some older open play actions can still show a technical database message when saving fails (Phase 7).
- The Phase 2A items for Phase 4 and the rankings page are unchanged.

## Checklist

- [x] One path for finishing open play matches
- [x] Conflicting scores can be reviewed by the host only
- [x] Corrections keep standings, records and brackets consistent
- [x] No new test failures
- [ ] Rated tournament corrections
- [ ] Migrations run on the development database
- [ ] Reviewed by the owner

**Recommended next phase:** 3, umpire assignment history and notifications.

---

# Phase 3 report: umpire assignments and notifications

**Date:** 23 December 2026 · **Scope:** findings M2, M3 and S10.

## What was found

- Open play courts already kept their umpire between matches, but replacing one erased who came before, and nothing stopped double assignments.
- Tournaments had no court umpires. The organizer was the scorer of every match.
- Umpires were told only when assigned and when a match started.
- Hosts could search accounts by part of an email address (S10).

## What changed

| Area | Now |
|---|---|
| Assignments | An umpire keeps a court until the event ends or the host removes or replaces them. Each assignment records the event, court, umpire, who assigned them, start, end and reason. |
| Tournaments | Organizers assign an umpire per court. Without one, the organizer scores, as before. |
| New matches | Each match gets the umpire of its court, also when it moves to another court. |
| History | Replacing an umpire keeps the old assignment. Finished matches, and scores waiting for the host, keep the umpire who scored them. |
| Overlaps | Assigning a busy umpire asks the host to confirm. Another host's event isn't named. |
| Notices | Assigned, next up, match ready, match live, match moved, match cancelled, new event time, reported score, removed or replaced, and event ended. |
| Duplicates | Each umpire notice has a key, so a repeated request can't send it twice. |
| Umpire page | `/umpire` shows each court with its current, next and finished matches, the score status, recent notices and the button to start scoring. |
| Search (S10) | People are found by name, or by a complete email address. |

**Tournament notices:** a draw fills every court at once, so the umpire is told about one match at a time. The next notice follows when the match before it is done.

**Database:** one migration. New table `umpire_assignments`, and a new empty column `dedupe_key` on `app_notifications`. Umpires already assigned in unfinished sessions are carried over; who assigned them was never stored. The carry-over and rollback were checked on a throwaway database.

**API, added:**

- `GET /umpire/assignments`: the signed-in person's own courts
- `GET /open-play/{session}/umpires`: history, host only
- `GET /tournaments/{tournament}/umpires` and `/umpires/candidates`: organizers only
- `PATCH /tournaments/{tournament}/courts/{court}/umpire`: organizers only

**API, changed:** `PATCH /open-play/{session}/courts/{court}/scorer` accepts `allow_overlap`. It returns `409` when the umpire is busy or the session has ended.

## Main files

- **Backend, new:** `UmpireAssignmentManager`, `UmpireNotifier`, `UmpireAssignment`, `UmpireAssignmentController`, `UmpireEventObserver`, `UmpireBoardView`, `UmpireDirectory`, `UmpireMatchLabel`, `UmpireOverlapException`
- **Backend, changed:** `OpenPlaySessionController`, `CourtAllocator`, `MatchLifecycleManager`, `OpenPlayBracketService`, `TournamentDraw`, `NotificationService`, `AppNotification`, `AppServiceProvider`, the older `TournamentController`, `OpenPlayController` and `MatchController`, `routes/api/v1/open-play.php`, `config/data-model-docs.php`
- **Frontend, new:** `umpire-hooks.ts`, `UmpireDashboard.tsx`, `UmpirePicker.tsx`, `TournamentUmpiresPanel.tsx`
- **Frontend, changed:** `LiveCourtGrid.tsx`, `NotificationInbox.tsx`, `open-play-hooks.ts`, and the routes, menus and tournament pages of both apps
- **Tests, new:** `UmpireAssignmentTest.php`, `TournamentUmpireTest.php`, `umpire-rules.test.ts`

## Tests

| Check | After 2B | After 3 |
|---|---|---|
| Backend tests | 1,058 of 1,068 passed, 9 failed, 1 skipped | 1,079 of 1,088 passed, 8 of the same 9 failed, 1 skipped |
| Frontend unit tests | 248 of 252 passed | 257 of 261 passed, the same 4 failed |
| Type check | Passed | Passed |
| Lint | 4 errors, 6 warnings | 4 errors, 6 warnings |

`MatchesSummaryDetailTest` passes or fails depending on a random value in the tournament factory. It was not fixed.

Checked in Chrome on the player app, at 390px for the host and 320px for the umpire, against a throwaway database: assigning, the overlap question, the ready notice, opening the scoreboard, and a tournament court.

**Not verified:** the new screens in the owner and staff portal were type-checked but not opened in a browser. The Playwright suite still can't run.

## Remaining issues

- **Push notifications are not built.** Notices show in the app, which checks every 10 seconds while open. Push needs a new package and server keys, so it needs approval.
- A draw made with the separate bracket tool (off by default) has no live scoring matches, so its courts get no umpire notices.
- Single tournament matches can't be given their own time, so only a new time for the whole event is announced.
- Someone who turned off match notifications gets no umpire notices. The umpire page still shows their courts.
- An umpire can be assigned to a court where they also play. The host is not warned.

## Checklist

- [x] Assignments last until the event ends or the host changes them
- [x] Every new match on the court gets its umpire
- [x] Every match that becomes ready sends its own notice, once
- [x] Past matches keep the right umpire
- [x] People who aren't assigned can't submit scores
- [ ] Push notifications
- [ ] Migrations run on the development database
- [ ] Reviewed by the owner

**Recommended next phase:** 4, payments, revenue ownership and organizer court bookings.

---

# Phase 4 report: payments, ownership and organizer court bookings

**Date:** 23 December 2026 · **Scope:** the Phase 4 brief and finding S9.

## What was found

- Organizers could create sessions and tournaments without booking a court. They also couldn't book one: the booking routes accepted player accounts only.
- A booking payment stored the staff member who recorded it as its owner. Players missed their own payments, and staff saw other people's.
- Tournament entry fees had no ledger. Cash couldn't be recorded, nothing could be refunded, and changing the fee changed what past entries owed.
- Booking payments could be recorded twice, above the balance, or on a cancelled booking.
- Venue scorers could take and refund fees. Organizers without a club had no ledger (S9).
- Deleting a club or a tournament erased its payment history.
- The payments list never loaded from the real server, because the app dropped the page details it needed.
- The hosting form compared Manila times with stored UTC times, so courts booked by others looked free.

## What changed

| Area | Now |
|---|---|
| Ownership | Every new payment records the payer, the owner of the money and who recorded it. Court bookings belong to the venue. Session and entry fees belong to the event's host. |
| Host change | A session's host can't change once players have paid. |
| Tournament fees | A full ledger: receipts, cash, partial payments, refunds and history. Entries keep the fee they agreed to. |
| Duplicates | Payment records are locked while they are saved, each form sends its own key, and one GCash or Maya reference can't pay a host twice. |
| Who sees what | Hosts see their own money only. Venue owners and managers see the venue's. Front desk records payments but can't refund event fees. Scorers see no receipts. Platform admins can read any ledger. |
| Personal history | **My payments** lists what a person paid for courts, sessions, tournaments and dues, including courts an organizer booked. |
| Audit | Recording, confirming, rejecting and refunding money is logged. |
| Hosting rule | Clubs and organizers need their own confirmed booking for every court and the whole time. Several bookings can be combined. It must be paid unless the venue takes payment on site. The server enforces this on every route, including offline sync. |
| No booking | Creating is disabled, with the reason and a link to find a court. |
| Lost booking | The event takes no players and can't start, the court is released, and the organizer is told. Booking the same time again restores it. |
| Tournament size | A draw that can't fit in the booked time is refused. |
| Deleting | Clubs and tournaments with payments on record can't be deleted. |

No money passes through CourtFlex and no commission was added.

**Older records:** events created before this phase keep working without a booking until they move. A session payment with no host on record keeps an empty owner. Older tournament payments never stored an amount, so the tournament's current entry fee was used.

**Database:** two migrations. New tables `event_court_bookings`, `tournament_fee_payments` and `tournament_fee_refunds`, and new columns on `payments`, `refunds`, `open_play_fee_payments`, `open_play_fee_refunds` and `tournament_participants`. The carry-over and rollback were checked on a throwaway SQLite database, not on MySQL.

**API, added:**

- `GET /me/payments`
- `GET /organizer/court-bookings`
- `GET /tournaments/{tournament}/payments`
- `POST /tournaments/{tournament}/entries/{participant}/payments` and `/refund`

**API, changed:**

- Booking routes accept organizers, who can hold several courts at once.
- Creating or moving an event can return `422` with a `booking` error. Starting or joining one that lost its booking returns `409`.
- Money requests accept an optional `idempotency_key`.
- Organizer ledgers accept `personal` hosts and report `pending` receipts separately.
- The older player tournament route refuses paid tournaments, because it skipped payment.

## Main files

- **Backend, new:** `OrganizerCourtBookings`, `BookingObserver`, `FeeRecipient`, `EventMoneyAccess`, `EventFeeReference`, `IdempotencyKey`, `TournamentFeeView`, `MyPaymentsView`, `ChecksCollectedFees`, `TournamentPaymentController`, `OrganizerCourtBookingController`, `MyPaymentController`, and the models `EventCourtBooking`, `TournamentFeePayment` and `TournamentFeeRefund`
- **Backend, changed:** the session, tournament, booking, payment, club and ledger controllers, `BookingAvailabilityService`, `PaymentVerificationService`, `CommunityRemoval`, `OrganizerLedgerView`, `routes/api/v1/compat.php`
- **Frontend, new:** `host-booking-hooks.ts`, `payment-hooks.ts`, `HostBookingPicker.tsx`, `TournamentPaymentsPanel.tsx`, `MyPaymentsPanel.tsx`, `MyPaymentsPage.tsx`
- **Frontend, changed:** `client.ts`, `SessionForm.tsx`, `NewTournamentPage.tsx`, `LedgerPanel.tsx`, `FeeForm.tsx`, `PlayersPanel.tsx`, `OrganizerPaymentsPage.tsx`, both tournament pages, and the portal's payment forms
- **Tests, new:** `OrganizerCourtBookingTest.php`, `PaymentOwnershipTest.php`, `host-booking-hooks.test.ts`, `payment-hooks.test.ts`
- **Tests, changed:** older tests that hosted events without a booking now book one first. `StrictRoleIsolationTest` now expects organizers to have court bookings.

## Tests

| Check | After 3 | After 4 |
|---|---|---|
| Backend tests | 1,079 of 1,088 passed, 8 failed, 1 skipped | 1,120 of 1,130 passed, the 9 known failures, 1 skipped |
| Frontend unit tests | 257 of 261 passed | 260 of 264 passed, the same 4 failed |
| Type check | Passed | Passed |
| Lint | 4 errors, 6 warnings | 4 errors, 6 warnings |

Checked in Chrome on the player app at 390px and 320px, against a throwaway database: hosting blocked without a booking, a booked court used for a session, a cash entry fee recorded and partly refunded, the organizer's ledger, and the player's history. The court itself was booked with a direct request, not through the booking form.

The ninth failure is `MatchesSummaryDetailTest`, which depends on a random factory value and passed in the Phase 3 run.

**Not verified:** the changed screens in the owner and staff portal were type-checked but not opened in a browser. The Playwright suite still can't run.

## Remaining issues

- Bookings made in the app last up to 5 hours, so a full-day tournament needs several bookings back to back.
- An organizer can type any start time, but the hosting form offers half-hour steps, so a booking at an odd time is rounded inward.
- After a partial refund the entry shows as owing that amount again, the same as open play fees.
- Raising a tournament's size after it was created is not checked against the booked time.
- An event saved offline without a valid booking is refused only when it syncs.
- Platform admins can read ledgers through the API, but the admin app has no screen for it.
- The mock API used in frontend tests doesn't enforce the booking rule.

## Checklist

- [x] Court booking payments belong to the venue
- [x] Session and entry fees belong to the host
- [x] Visibility follows ownership and permissions on the server
- [x] Organizers can't create events without an eligible booking
- [x] Conflicting schedules and duplicate payments are prevented
- [ ] Migrations checked on MySQL
- [ ] Migrations run on the development database
- [ ] Reviewed by the owner

**Recommended next phase:** 5, public live boards.

# Phase 5 report: live open play and tournament pages

**Date:** 23 December 2026 · **Scope:** the Phase 5 brief and findings M8 and M9.

## What was found

- Sessions created in the app never got a public page: they were stored as private, with no address and no way to change it.
- "Unlisted" sessions opened without their link. Private and unlisted tournaments were listed and open to everyone.
- The public playoff data carried account ids. The tournament page showed everyone who had paid and how.
- Limited player profiles were shown in full on public pages.
- The public board ranked by wins only. The host's board and playoff qualification each used another order, so the board could disagree with who qualified. Playoff results also changed the qualifying standings.
- When a refresh failed, the live board was replaced by an error. Nothing said that scores were old.
- Playoffs couldn't start when two teams shared the same first names.

## What changed

| Area | Now |
|---|---|
| Who can watch | The host chooses **Everyone**, **Only with the link** or **Private** under **Live page**, with a link and QR code. The server enforces it on the session board, tournament pages, lists and private tournaments' matches. Going private stops old links. Changes are logged. |
| Not published | Drafts and sessions waiting for approval stay hidden from the public. |
| Session board | Host, venue, courts, schedule, live scores, next matches, queue, standings, playoffs and results, without signing in. |
| Updates | Every 5 seconds while playing, every 30 before the start, and stopped at the end. |
| Lost connection | The last scores stay on screen, marked offline, reconnecting or not updated, with the time. |
| Standings | One rule for the public board, the host's board and playoff qualification. It follows the event's tie-break setting, and ties always resolve the same way. Playoff matches no longer count. |
| Tournament leaderboard | Follows the podium, the round-robin table or how far each team went, and shows who is still in. |
| Photos | Shown in rosters, queues, courts, match cards, brackets, playoffs, standings, results and match pages. Initials are used when there is no photo. |
| Privacy | People outside an event see limited profiles as a first name without a photo. Entry payment details are shown only to that player and the organizers. |
| Speed | The default pictures went from about 300 KB to 15 KB each. The board's database work no longer grows with the number of matches. |

**Changed default:** new sessions start as **Everyone**, and members-only sessions as **Private**. Existing sessions stay private until their host changes them.

**Live connection:** the app still refreshes on a timer. The events for a live connection exist in the backend, but using them needs new packages and a server process that stays running. Timed updates are recommended for now.

**Database:** no migration.

**API, added:**

- `PATCH /open-play/{session}/share`
- `GET` and `PATCH /tournaments/{tournament}/share`

**API, changed:**

- `GET /public/open-play/{slug}/live` has more fields. The old name lists are still there.
- `GET /tournaments/{tournament}` accepts `token`, and returns `404` when the viewer may not watch.
- Tournament entries, matches and playoff teams include photos. Session details include `live_slug`.
- Live pages have their own request limit, 1,200 a minute per address, because everyone at a venue shares one.

## Main files

- **Backend, new:** `EventVisibility`, `PublicPlayer`, `EventShareController`
- **Backend, changed:** `PublicBoardView`, `StandingsTally`, `LeaderboardService`, `QualificationService`, `PlayoffBracketEngine`, `PlayoffTeamGenerator`, `ShareService`, `SyncBootstrapService`, `CompetitionView`, `MatchView`, `Contract`, `AppServiceProvider`, the session, tournament and match controllers, `routes/api/v1/open-play.php`, `routes/api/v1/compat.php`
- **Frontend, new:** `LiveStatus.tsx`, `EventSharePanel.tsx`, `AvatarStack.tsx`, two smaller default pictures
- **Frontend, changed:** `PublicLiveBoardPage.tsx`, `PlayerAvatar.tsx`, `PlayoffBracketPanel.tsx`, the session console panels, `SessionPage.tsx`, `LandingPage.tsx` (header), both apps' tournament and match pages, and the open play, tournament and match hooks, types and schemas
- **Tests, new:** `LiveEventPagesTest.php`, `live-refresh.test.ts`, `live-event.test.tsx`

## Tests

| Check | After 4 | After 5 |
|---|---|---|
| Backend tests | 1,120 of 1,130 passed, 9 failed, 1 skipped | 1,138 of 1,147 passed, 8 known failures, 1 skipped |
| Frontend unit tests | 260 of 264 passed | 270 of 274 passed, the same 4 failed |
| Type check | Passed | Passed |
| Lint | 4 errors, 6 warnings | 4 errors, 6 warnings |

Checked in Chrome on the player app against a throwaway database, at 390px and 320px: a guest watching a session, a tournament and a playoff bracket; scores changing without a refresh; the offline and reconnecting signs; a private session and a link-only tournament; and the host changing who can watch. The match page was checked at 390px only. Scores were changed directly in the database, not through the scorer.

**Not verified:** the owner and staff portal screens were type-checked but not opened in a browser. The Playwright suite still can't run.

## Remaining issues

- A score can take about 5 seconds to appear.
- Matches from open play sessions can still be opened by their number, even when the session's board is private. Limited profiles stay hidden there.
- The session's own page still shows its roster to everyone. **Private** covers the live board only.
- The separate shared bracket pages, off by default, show names without photos.
- The result review screen shows names without photos.
- On phones under 360px wide, the light and dark switch is hidden from the public header so the menu fits.

## Checklist

- [x] The public can watch published live events
- [x] Private and link-only events are enforced on the server
- [x] Live scores and brackets update without a refresh
- [x] Photos appear consistently, with initials as the fallback
- [x] Standings follow finalized results and one tie-break rule
- [ ] Owner and staff portal screens checked in a browser
- [ ] Reviewed by the owner

**Recommended next phase:** 6, mobile layouts from 320px.

---

# Phase 6 report: mobile layouts, live scoring and the installed app

Every page a role can open was opened in Chrome at 320, 390, 768, 1024 and 1440px, before and after the changes: 7 roles and about 107 pages, against a throwaway database.

## What was found

| Problem | Where |
|---|---|
| Pages scrolled sideways | Admin dashboard, admin user page, session page, venue Today, session console, session edit |
| Text under 11px | About 600 places |
| iPhone zooms in when a field is tapped, because its text is under 16px | Every form |
| Columns too narrow at 1024px, where the sidebar takes the room | Start a club, session page, organizer profile, admin dashboard |
| Long names, prices and stat labels cut off | Cards, stat tiles, profiles |
| Stray commas when a place has no city | Venue, club and court cards |
| One tap on "Submit result" ended a match for good | Scoring screen |
| The scoring board didn't fit a small phone, and the menu bar covered it | Scoring screen |
| **The offline sync failed for signed-in people** when a club was included, so only pages already opened were saved | Server. It read a club column that doesn't exist |

## What changed

| Area | Now |
|---|---|
| Layout | No page scrolls sideways at any of the five widths. Wide brackets still scroll inside their own frame. |
| Text and fields | Nothing under 11px. Fields use 16px below desktop width. |
| Stats and tables | Tiles become label and value rows on phones. Long names wrap. |
| Pop-up footers | Buttons wrap instead of running off the edge. |
| Scoring | Both sides are at least 178px tall on a 320 x 568 phone. Names, photos and status stay visible. The menu bar and install banner are hidden while scoring. |
| Correcting a score | Undo and history stay in reach under the board. |
| Submitting a result | A second step shows the winner and score before anything is final. |
| Sync status | "Score saved", "Saving", "Last tap not sent yet" or "Offline", always in the same place. |
| Start a club | The form comes before the preview on phones and tablets. |
| Offline sync | The first sync now works for every role that was failing, and includes the person's clubs. |

**Unchanged:** scoring and results still need a connection. The service worker and the offline queue weren't changed.

**Database:** no migration.

**API:** no new or removed routes. `GET /sync/bootstrap` no longer fails, and `created_by` on a club now holds who started it.

## Main files

- **Backend:** `SyncBootstrapService.php`
- **Frontend, new:** `ScorerParts.tsx`
- **Frontend, changed:** `theme.css`, `cn.ts`, `Sheet.tsx`, `Segmented.tsx`, `SidebarCollapseButton.tsx`, `RouteBreadcrumbs.tsx`, `format.ts`, both `MatchPage.tsx` files, `SessionForm.tsx`, `SessionPage.tsx`, `StartClubPage.tsx`, `ClubPage.tsx`, the organizer pages, and the admin dashboard, user, settings and detail pages. The text size change touches 94 files.
- **Tests:** `scorer-parts.test.tsx` (new), one test added to `SyncStatusAndBootstrapTest.php`, and one step added to `e2e/matches.spec.ts`

## Tests

| Check | After 5 | After 6 |
|---|---|---|
| Backend tests | 1,138 of 1,147 passed, 8 known failures, 1 skipped | 1,138 of 1,148 passed, the same 8 plus one that fails at random, 1 skipped |
| Frontend unit tests | 270 of 274 passed | 277 of 281 passed, the same 4 failed |
| Type check | Passed | Passed |
| Lint | 4 errors, 6 warnings | 4 errors, 6 warnings |

The test that fails at random is `MatchesSummaryDetailTest`. It was already doing so before this phase.

Also checked in Chrome on a phone-sized screen:

- **Scoring:** a rally, an undo, a tap made without a connection (sent once after reconnecting, no duplicate), going back from the confirm step, and submitting.
- **Menus and pop-ups:** the More menu and notifications for four roles, the guest menu, and eight pop-ups at 320px.
- **Installed app features:** bookings open without a connection after a reload, and "Update" loads the new version.
- **Keyboard:** visible focus on the first 14 stops of four pages.
- **Contrast:** 13 pages in dark and light mode. Text over gradients couldn't be measured.

The last few layout fixes were rechecked at 320 and 1024px only.

**Not verified:** a real iPhone or Android phone, the app installed on a home screen, and screen readers. The Playwright suite wasn't run.

## Remaining issues

- **Light mode contrast:** the brand green reads at about 3.6 to 3.8 to 1, as text and behind white button labels. The guideline is 4.5 to 1. The owner chose to keep the brand green as it is (December 23, 2026).
- Player names on the public live board are 19px tall links, and half-hour slots on the booking calendar are 29px tall.
- Offline viewing covers only what loaded before the connection dropped.
- For phase 7: some screens show raw server wording, such as "You do not possess the required role [sysadmin] for this API endpoint", and some empty states appear as errors.

## Checklist

- [x] No sideways page scrolling from 320px to 1440px
- [x] Menus, forms and pop-ups fit a 320px phone
- [x] Scoring fits a small phone, with undo, sync status and a confirm step
- [x] A retried score is saved once
- [x] Offline viewing and app updates still work
- [x] Brand green in light mode: reviewed, kept as is by the owner
- [ ] Checked on real phones
- [ ] Reviewed by the owner

**Recommended next phase:** 7, plain-language messages.

---

# Phase 7 report: plain messages and error handling

Every message the server and the apps can show was listed and read: errors, alerts, field errors, confirm steps, empty states and offline wording.

## What was found

| Problem | Where |
|---|---|
| **Database errors could reach the screen** | 33 places in the open play, playoff and umpire endpoints passed any failure's text to the host |
| Messages named roles, permissions, status codes and technical flags | Access checks, session and bracket endpoints |
| The offline panel showed raw data, version numbers and record ids | Offline changes and conflicts |
| Deleting an unsent change happened on one tap, with no way back | Offline changes |
| One tap cancelled a match, confirmed or turned down a payment, removed a team, a closure or a photo | Host console, payments, courts |
| Empty states shown as errors | Rankings, venue plan, club sessions for guests, backups and error logs for ordinary admins |
| The same alert stacked up when repeated | All apps |
| The crash page showed the technical error, and promised data was safe without knowing | All apps |
| Match counts showed 0 when the list had failed to load | Matches |

## What changed

| Before | Now |
|---|---|
| "You do not possess the required role…" | "You don't have permission…", without role names |
| Invalid state transition | "This match has already ended." |
| "These credentials do not match our records." | "That email and password don't match. Check them, or reset your password." |
| "The given data was invalid." | The first thing to fix |
| Database or code error | "Something went wrong on our side. Try again in a moment…" |
| Server busy or updating | "CourtFlex is busy or being updated. Try again in a few minutes." |
| Not found | Names the missing thing: "We couldn't find that match…" |
| Raw data in a conflict | "What you did" next to "What's saved now", with labels |

- **Details stay in the server log.** The person only sees text written for them.
- **Confirm steps** use one shared pop-up. It says what will happen, and its button names the action. It now covers the one-tap actions listed above.
- **Repeated alerts** replace the earlier one.

**Unchanged:** the offline banner was already accurate. It says scores, results and payments need a connection, and doesn't promise they will sync. No message announces a next match unless one is ready.

**Database:** no migration.

**API:** no new or removed routes, and status codes and response shapes are the same. Only message text changed, so anything outside these apps that compares exact message text needs checking.

## Main files

- **Backend, new:** `PlainErrorMessage.php`
- **Backend, changed:** `bootstrap/app.php`, `ApiResponse.php`, `InvalidStateTransitionException.php`, `HasStateMachine.php`, `AppServiceProvider.php`, five access middleware, `AuthController.php` (Compat), the open play, playoff, umpire and bracket controllers, and the messages in the open play, bracket, sign-in and sync services
- **Frontend, new:** `ConfirmSheet.tsx`, `plain-words.ts`
- **Frontend, changed:** `client.ts`, `Toast.tsx`, `ErrorBoundary.tsx`, the offline panels, `LiveCourtGrid.tsx`, `UpNextPanel.tsx`, `PlayersPanel.tsx`, `TournamentPaymentsPanel.tsx`, `SessionTeamsPanel.tsx`, `PlayoffBracketPanel.tsx`, `ClosuresSection.tsx`, `CourtPhotosTab.tsx`, `RankingsPage.tsx`, `ClubPage.tsx`, `CourtPage.tsx`, `MatchesPages.tsx`, `SubscriptionPage.tsx`, and the admin `guards.tsx` and `router.tsx`
- **Tests, new:** `PlainErrorMessagesTest.php`, `plain-messages.test.ts`, `plain-messages.test.tsx`. Six existing backend test files were updated to the new wording.

## Tests

| Check | After 6 | After 7 |
|---|---|---|
| Backend tests | 1,138 of 1,148 passed, 9 failed, 1 skipped | 1,147 of 1,157 passed, the same 9 failed, 1 skipped |
| Frontend unit tests | 277 of 281 passed | 288 of 292 passed, the same 4 failed |
| Type check | Passed | Passed |
| Lint | 4 errors, 6 warnings | 4 errors, 6 warnings |

Also checked in Chrome at 320px, with a production-like server: a wrong password, seven missing pages, a venue the person doesn't work at, a server failure carrying a database error, a proxy error page, the four empty states, the offline panel, and the cancel-match step.

**Not verified:** the other new confirm steps and a real conflict weren't clicked through in the browser. Real phones and screen readers weren't tested. The Playwright suite wasn't run, and may contain old wording.

## Remaining issues

- Some older endpoints that these apps don't use still have stiffer wording.
- Messages are in English only.
- `MatchesSummaryDetailTest` failed at random because `TournamentFactory` sometimes left the entry fee or team limit empty. Fixed after the full run above; that test and the tournament tests were rerun.

## Checklist

- [x] No database errors, code names or status codes in messages
- [x] Technical details kept in the server log
- [x] Errors say what happened and what to do next
- [x] Final match and payment actions ask first
- [x] Repeated alerts don't stack
- [x] No offline promise the app can't keep
- [ ] Reviewed by the owner

**Recommended next phase:** 8, landing page and navigation.

---

# Phase 8 report: landing page and navigation

## What was found

| Problem | Where |
|---|---|
| No Home link, and seven menu items, some leading to sections of the landing page | Public menu |
| The phone menu didn't mark the current page, close with Escape or an outside tap, or scroll on short screens | Public menu |
| Different names for the same page, such as "Discover courts" and "Find courts" | Public and signed-in menus |
| Venue and admin accounts got a vague "Open app" button | Public menu |
| Umpire was missing from the phone menu. So was the organizer dashboard | Player app |
| No real courts, tournaments or live events on the page | Landing page |
| Claims the app can't back up: a "Next payout" amount, payments that "reconcile themselves", "Live" on a made-up booking, and a fixed list of areas | Landing page |
| Shared links had no preview, because the preview tags were only added by script | All public pages |
| Privacy Policy, Terms and several other pages were titled "Page Not Found" and hidden from search | Page titles |
| Visitors downloaded the host console and admin code. The browser tab icon alone was 117 KB | First visit |

## What changed

| Area | Now |
|---|---|
| Public menu | Home, Find courts, Open play, Tournaments, Rankings, Sign in, Register. The same names are used everywhere |
| Phone menu | Marks the current page, has rows at least 48px tall, scrolls on short screens, closes with Escape, an outside tap or a page change, and stays above the install banner |
| Signed-in accounts on public pages | A button to their own area: My venue, Admin, Organizer or My home |
| Player phone menu | Umpire added, and the organizer dashboard for organizers |
| Landing page | Court search, courts you can book, what's being played now, open play, tournaments taking entries, how booking works, features, paying, owners, questions |
| Empty and failed data | Each section says so and offers a next step. The live section only shows when something is being played |
| Copy | Unsupported claims removed. Sample cards are marked "Example" |
| Animation | Scroll and entrance effects removed from the landing page |
| Accessibility | "Skip to main content" on the landing page and most public pages, and real headings in the footer |
| Search and sharing | Preview tags in the page itself, correct titles, and both legal pages in the sitemap |

| Measured | Before | After |
|---|---|---|
| Main script, compressed | 345 KB | 266 KB |
| Each logo file | 69 to 74 KB | 27 to 29 KB |
| Tab icon | 117 KB | 5 KB |
| Content jumping while loading, at 1024px | 0.136 (during this work) | 0 |

Visitors also no longer wait for the sign-in check before seeing the page.

**Community feed:** not in the menu, because the page doesn't exist until phase 9.

**Database and API:** no changes. No backend file was touched.

## Main files

- **New:** `SiteChrome.tsx` (header and footer), `LandingEvents.tsx`, `landing-data.ts`, `landing-data.test.ts`
- **Changed:** `LandingPage.tsx`, `HeroBoard.tsx`, `App.tsx`, `layout.tsx`, `portal.ts`, `RouteSeo.tsx`, `LegalPage.tsx`, `sitemap.xml`, the three `index.html` files, `hooks.ts` (api), the shared logo component, `theme.css` (stand-in font), and the `package.json` of api, features and ui (marks unused code as safe to leave out)
- **Images made smaller:** `favicon.png` and both logo `.webp` files. The artwork is the same.
- **Browser test updated:** `join.spec.ts`

## Tests

| Check | After 7 | After 8 |
|---|---|---|
| Frontend unit tests | 288 of 292 passed | 293 of 297 passed, the same 4 failed |
| Type check | Passed | Passed |
| Lint | 4 errors, 6 warnings | 4 errors, 6 warnings |
| Backend tests | 1,147 of 1,157 passed | Not rerun, as nothing changed there |

Also checked in Chrome:

- The landing page at 320, 390, 768, 1024 and 1440px, and in light mode at 390px.
- The phone menu upright and sideways, court search, the skip link and page titles.
- The way back for a venue owner, an admin and an organizer.
- All 107 pages at 390px: no script errors and no sideways scrolling.
- Bookings still open without a connection.

**Not verified:** real phones, screen readers, and how a shared link looks in Messenger or Facebook. The Playwright suite wasn't run. `join.spec.ts` still expects an older heading on the Join page, which was already out of date.

## Remaining issues

- On a simulated slow phone connection the first visit took 9 to 12 seconds, with a test server that doesn't compress files. Production should have compression (gzip or Brotli) turned on. This hasn't been checked.
- Shared links to a venue, session or tournament show the general CourtFlex preview, not their own.
- The clubs list needs an account, so visitors are asked to register instead.

## Checklist

- [x] Clear public menu, adapted to each role
- [x] Phone menu opens, closes, scrolls and marks the current page
- [x] Real courts, open play, tournaments and live events
- [x] No unsupported claims, less animation
- [x] Smaller first download, correct titles and link previews
- [ ] Community feed link (phase 9)
- [ ] Reviewed by the owner

**Recommended next phase:** 9, community feed.

---

# Phase 9 report: community feed

## What was found

| Finding | What it meant |
|---|---|
| No feed, posts, comments or reactions existed | New tables, API and pages were needed |
| Advertisements already existed, with an admin page and a carousel on the player home | Reused as they are for sponsored cards. No second ad system |
| Notifications, the audit log, clubs and events already existed | Reused for comment alerts, moderation history and links |
| Notification links only opened match and session pages from the admin area | Feed links added |

## What changed

| Area | Now |
|---|---|
| Where it is | `/feed` for players and visitors, and inside the organizer, owner and staff areas. "Community feed" is in every menu |
| Visitors | Read public posts. Liking, commenting and posting ask them to sign in, then bring them back to the post |
| Posts | Text, up to 4 photos, a type, a linked event or court, and who can see it: everyone, signed-in people, or a club's members |
| Interaction | Like, comment, reply, edit and delete your own, share, report |
| Sponsored | Paid banners appear between posts with a "Sponsored" label. Court ads and promos from venues are labelled as such |
| Moderation | Admin page with reports, posts, restricted people and history. Hiding needs a reason, which the author sees |
| Speed | 10 posts at a time, photos load as you scroll, and the feed is a separate 11 KB download |
| Offline | Posts already on screen stay. Writing and liking are turned off until the connection returns |

### Who can post what

| Account | Posts as | Types |
|---|---|---|
| Player | Themselves | Community |
| Organizer | Themselves, or a club they run | Community, open play, tournament, event. Clubs also post club updates |
| Owner, manager | The venue, or themselves | Court ad, promo, open play, tournament, event, community |
| Front desk, scorer | Themselves | Community |
| Admin | CourtFlex | Any type |

The server decides this. The screens only show the choices it returns.

### Limits against spam

| Action | Limit |
|---|---|
| Posts | 3 a minute, 20 a day |
| Comments | 10 a minute, 100 an hour |
| Likes | 60 a minute |
| Reports | 5 a minute, 50 a day. One report per person for each post or comment |
| Photos | JPG, PNG or WebP, up to 5 MB each. Redrawn by the server, which removes the location a phone saves in them |

**Database:** one new migration, `2026_12_23_120000_create_community_feed_tables`, adds six tables: posts, photos, reactions, comments, reports and restrictions. No existing table changes. It hasn't been run on the development database.

**API:** new addresses under `/api/v1/feed` and `/api/v1/admin/feed`. No existing address changed.

## Main files

- **Backend, new:** `FeedController`, `AdminFeedController`, `FeedService`, `FeedImageStore`, `FeedAccess`, `FeedView`, six `Feed…` models, two factories, `CommunityFeedTest`
- **Backend, changed:** `compat.php` and `admin.php` routes, `AppServiceProvider` (limits), `data-model-docs.php`, `ClubFactory` (its test data was sometimes invalid)
- **Frontend, new:** `packages/api/src/feed.ts`, `packages/features/src/feed/`, `CommunityFeedPages.tsx` (player), `CommunityFeedPage.tsx` (admin), `feed.test.ts`, `feed-rules.test.ts`
- **Frontend, changed:** routes and menus of the four apps, `SiteChrome.tsx`, `RouteSeo.tsx`, `sitemap.xml`, `NotificationInbox.tsx`, `AdvertisementsPage.tsx` (one sentence)

## Tests

| Check | Before | After 9 |
|---|---|---|
| Backend tests | 1,147 of 1,157 passed | 1,189 of 1,198 passed: the same 8 failed, 1 skipped |
| Frontend unit tests | 293 of 297 passed | 307 of 311 passed, the same 4 failed |
| Type check | Passed | Passed |
| Lint | 4 errors, 6 warnings | 4 errors, 6 warnings |

New: 41 backend tests and 14 frontend tests.

Also checked in Chrome, with test accounts for each role:

- Posting with a photo, liking, a refused like going back, commenting, replying, editing, deleting, sharing and reporting.
- Hiding and restoring a post, restricting a person and lifting it, and the history of each.
- Signing in from a post and returning to it, event links, loading more posts, and losing the connection.
- All 121 pages at 390px: no script errors and no sideways scrolling. The feed was also opened at 320 and 1280px.

**Not verified:** real phones, screen readers, and many people using the feed at once. Like counts are protected by a database rule and atomic updates, but weren't load tested.

## Remaining issues

- **Browser crash in the page checker.** The script that opens every page made Chrome and Edge crash at random (code `0xc0000005`, a fault inside the browser). It happened on pages old and new. About 1,000 page loads in separate tests, quick and slow, had none, and neither did the final check with a fresh browser every six pages. The cause wasn't found. Worth watching for on real devices.
- A shared post shows the general CourtFlex preview, not its own text or photo.
- A hidden post's photo files stay on the server at addresses that can't be guessed.
- No advertisement billing, as instructed. It needs approved pricing and rules first.

## Checklist

- [x] Posting rights by role, decided by the server
- [x] Likes, comments, replies, sharing and reports
- [x] Sponsored content clearly labelled
- [x] Moderation, restrictions and history
- [x] Rate limits, photo limits and content checks
- [x] Pages of posts, loading and empty states, phone layout
- [x] Community feed link in the menus (left over from phase 8)
- [ ] Migration run on each environment
- [ ] Reviewed by the owner

**Recommended next phase:** 10, release gate.

---

# Phase 10 report: release gate

**Result: not ready for production yet.** All automated tests pass on SQLite and MySQL 8.4, and no critical defect is known in the code. Three things must happen first:

1. **Try the update on a copy of the production database.**
2. **Replace the placeholder privacy policy and terms.** The text is marked as a draft and has made-up contact details. A deploy also doesn't load it, so the pages would be empty.
3. **Change `TRUSTED_PROXIES` on the server** (see below).

Nothing was deployed or committed.

## What was found

| Finding | What it meant |
|---|---|
| The deployment guide set `TRUSTED_PROXIES=*` | Behind two proxies every visitor looks like one address, so all of them share one rate limit. The guide listed that symptom and advised the setting that causes it |
| The daily ranking save repeated every minute instead of once a day | On SQLite the second save failed and the page showed an error. It happened in the development app during this phase. On any database, two people opening a board at once could collide |
| The app's own pages were sent without browser safety headers | Other sites could show CourtFlex inside a frame. The backend already sent these headers |
| 8 backend and 4 frontend tests had failed since before phase 1 | All 12 were out of date. None showed a broken feature |
| Privacy policy and terms are loaded by a separate command | They would be missing after a normal deploy |

## What changed

| Area | Now |
|---|---|
| Proxies | The example file, guide and system admin panel use a list of private ranges. A test reads the example file and checks three cases, including a faked address |
| Rankings | Saved once a day in one step that can't collide |
| Safety headers | Added to every page and file the frontend server sends |
| Outdated tests | Corrected to match the current rules, listed below |
| Lint | The 4 errors are fixed |

**Tests changed to match current behaviour. The owner should confirm the first two are intended:**

- An owner can remove a court's last photo. The old test expected a refusal.
- A new venue is live as soon as it signs up, with no approval step. The old tests expected approval first.
- A host can check players in at any time before the start. The old test expected a 2-hour limit.
- The system admin panel has its own sign-in. A new test checks that a main app sign-in doesn't open it.
- Staff can use Google only if the account was made with Google.
- The other three were a rounding comparison, a deleted file named in a document, and a missing database setting.

**Database:** no new migration. The payment ownership migration does the same work faster. **API:** no change.

## Main files

- **Backend:** `config/database.php`, `SyncPushService`, the payment ownership migration, `RankingSnapshotService`, `SystemConfigService`, `panel.blade.php`, `config/trustedproxy.php`, `.env.docker.example`, `DOCKER_VPS_DEPLOYMENT.md`, `docs/workflows/open-play.md`
- **Backend tests, new:** `ReleaseScenariosTest`, `TrustedProxiesTest`. **Changed:** `GeographicRankingsTest`, `SysadminPanelWebTest`, `RoleSpecificAuthTest`, `CompatOwnerSettingsTest`, `ProductionAppUrlTest`, `FairnessCalculatorTest`, `TelegramBackupStorageTest`
- **Frontend:** `Dockerfile`, `deploy/nginx/default.conf`, `deploy/nginx/security-headers.conf` (new), `PaginationBar.tsx`, `LiveDashboard.tsx`, `PlayoffBracketPanel.tsx`, two portal test files, one browser test file

## Tests

| Check | Before | After 10 |
|---|---|---|
| Backend tests, SQLite | 1,189 of 1,198 passed, 8 failed, 1 skipped | 1,206 of 1,207 passed, 0 failed, 1 skipped |
| Backend tests, MySQL 8.4 | Never run | 1,206 of 1,207 passed, 0 failed, 1 skipped |
| Frontend unit tests | 307 of 311 passed | 311 of 311 passed |
| Type check and 4 builds | Passed | Passed |
| Lint | 4 errors, 6 warnings | 0 errors, 6 warnings |
| Pages opened in Chrome at 390px, all roles | 121, no script errors | 121, no script errors |
| Offline viewing and app update | Passed | Passed |

### The six scenarios

| Scenario | Result | How it was checked |
|---|---|---|
| A. Umpire keeps the court | Passed | New test, start to finish |
| B. Bracket progression | Passed | Existing tests of each step, not one continuous run |
| C. Payment ownership | Passed | New test. The venue sees 1,000 for the court, the organizer sees 150 for the entry fee |
| D. No booking, no event | Passed | New and existing tests of the API |
| E. Offline scoring | Not offered | Turned off by the approved decision. Tests cover duplicate and late scores sent by older copies of the app |
| F. Host and umpire score at once | Passed on SQLite. Failed on MySQL, now fixed | Requests sent together to two servers |

On SQLite, in 24 rounds of scenario F, every match ended with one result and player totals counted once. Every different umpire score the server accepted was kept for review. Two requests got a temporary "Try again" error because SQLite allows one writer at a time. Nothing was half-saved.

### Security

| Check | Result |
|---|---|
| Addresses that change data without sign-in | Only sign-in, sign-up, guest booking, payment callbacks and error reports. All have rate limits |
| Admin addresses | All need an admin account, except admin sign-in and password reset |
| Secrets in the repositories | None found |
| Known weaknesses in packages | One medium, in `league/commonmark`. The app's own use of it only reads its own documents |
| Roles, tenants, uploads, repeated payments, audit history | Covered by the tests of phases 2 to 9 |

### Migrations and rollback

- A copy of the development database was rolled back by 7 migrations and migrated again. No broken links or damaged data.
- The same was done on MySQL 8.4 with 20,000 bookings and payments. See "MySQL test".
- **Rolling back deletes what the new tables hold:** tournament payments and refunds, umpire assignments, score reviews, home moves, legal acceptances and the feed.
- During this check a script of mine ran the data steps of all migrations against the development database by mistake. The roles, permissions, settings and memberships were compared with a fresh install and match, and no timestamped row had changed. The script can no longer reach it.
- The feed migration has since been run on the development database. None of the phase 10 commands did that.

### MySQL test

Run on a temporary MySQL 8.4.13 database, removed afterwards.

| Check | Result |
|---|---|
| All 100 migrations on an empty database | Passed |
| Roll back 7 and run them again with 20,000 bookings and payments | Passed. Totals unchanged, every payer correct |
| Backup and restore | Passed. Same tables, payments and total |
| Two people booking the same slot, 8 rounds | One got it each time |
| Two offline bookings for the same slot, 8 rounds | One got it each time |
| Two people taking a tournament's last place, 8 rounds | One got it each time |
| Host and umpire sending different scores, 12 rounds | Correct after the fix below |

Problems it found:

| Problem | Status |
|---|---|
| Host and umpire sending different scores at the same moment miscounted wins and losses in 11 of 12 rounds. For brand-new players the host saw an error | **Fixed.** MySQL now uses the "read committed" level, so a request that waited sees what was saved. It can be changed with `DB_ISOLATION_LEVEL` |
| Syncing an offline booking didn't lock the court first | **Fixed** |
| The payment migration took about 2 minutes for 20,000 payments | **Fixed.** Now 3 seconds, with identical results |
| The advertisements migration was replaced by one with another name on December 3. A database that ran the old one stops with "Table 'advertisements' already exists". This broke the local Docker install on December 7 | **Production is not affected**: the owner ran the query below on December 23, 2026 and it returned no rows. The local Docker database still is |

To check any other database for the last one, run this read-only query. One row means it is affected:

```sql
select migration from migrations where migration = '2026_11_16_000005_create_advertisements_and_requests_tables';
```

If it is affected, the old advertisement tables must be moved or removed before the update. Look at what they hold first.

**Not verified:** Redis and the full Docker setup, a copy of real production data, the new web server headers in a running server, real phones, screen readers, and heavy traffic.

## Release steps

1. Approve the results and commit both repositories. The guide pulls the `main` branch, but the work is on `master`.
2. Restore a copy of the production database into MySQL 8.4 and run the migrations there. Check payments and bookings afterwards.
3. Set `TRUSTED_PROXIES=10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,127.0.0.1`. Behind Cloudflare, add its ranges.
4. Back up the production database and confirm the backup restores.
5. Deploy the backend first, then the frontend. Migrations run by themselves.
6. Publish the reviewed privacy policy and terms with the admin API (`/api/v1/admin/legal`). The admin app has no screen for this yet.
7. Check sign-in for each role, one booking, one session and one payment.

**To go back:** put the previous code back and leave the new tables in place. The new tables and columns are additions, but the old code hasn't been tested against them, so try this in step 2. If data is damaged, restore the backup. Use the migration rollback only if losing the data listed above is acceptable.

## Remaining issues

- **Decisions for the owner:** last court photo, and venues going live without approval.
- The admin app has no screen to edit or publish the privacy policy and terms.
- Updating `league/commonmark` needs approval as a package change.
- Cancelled playoff matches: the host must use a walkover instead. Cancelling is refused.
- A rated tournament winner can't be corrected.
- Raising a tournament's size after creation isn't checked against the booked time.
- Matches from a private session can still be opened by number.
- Push notifications, link previews for single events, and advertisement billing are not built.
- Three leftover scripts sit in the frontend repository: `repro-layout.mjs`, `tmp-check-session.mjs` and `tmp-check-session2.mjs`.
- Smaller items are listed under each earlier phase.

## Checklist

- [x] All automated tests, type checks and builds pass
- [x] Six scenarios checked, with E off by decision
- [x] Security review of addresses, secrets and packages
- [x] Migrations, rollback, backup and restore tried on MySQL 8.4
- [x] Known critical and high-priority code defects fixed
- [x] Advertisements migration checked on production (not affected)
- [ ] Migrations run on a copy of the production database
- [ ] Final privacy policy and terms
- [ ] `TRUSTED_PROXIES` changed on the server
- [ ] Reviewed by the owner
- [ ] Approval to deploy

**Recommended next step:** try the update on a copy of the production database. This was the last phase.
