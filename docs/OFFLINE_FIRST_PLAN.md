# CourtFlex offline-first: audit and plan

Date: 25 December 2026. Covers the frontend (`CourtFlex`) and the backend (`pickleball-booking-app`).

## 1. What already exists

CourtFlex already has most of the offline infrastructure the brief asks for. The work is to finish it and wire it into the screens people use at events, not to build a second system.

| Piece | Where | State |
|---|---|---|
| Service worker (Workbox via `vite-plugin-pwa`) | `apps/player/vite.config.ts` | Precaches the player app. Caches the owner, staff and Admin shells network-first. Never caches `/api` or `/sanctum`. Asks before updating. |
| Local database (Dexie 4, `courtflex_offline_v1`, version 20) | `packages/api/src/offline/database*.ts` | 21 tables with versioned migrations: cached users, clubs, courts, bookings, open play sessions, participants, matches, teams, score events, brackets, tournaments, sync queue, conflicts, metadata. Survived the PWA update test. |
| Read-through cache | `withOfflineQueryCache` in the hooks | Used by the player and organizer screens; those load offline. |
| Offline sign-in | `offlineManager`, `isOfflineSessionExpired` | Time-limited copy of the signed-in account. Only a real 401 signs someone out. |
| Sync queue and engine | `sync-queue.ts`, `sync-engine.ts`, `sync-worker.ts`, `sync-lock.ts`, `retry-manager.ts`, `connectivity-manager.ts` | Durable queue, backoff, a lock shared across tabs, push then pull, id mapping for records made offline, conflicts table. |
| Queued actions | `module-actions.ts` | Provisional booking and cancellation, score event, open play participation, tournament match update, organizer participant, match and session actions, profile. |
| Backend sync API | `routes/api/v1/sync.php`, `app/Services/Sync/*` | Device registration, bootstrap, push (idempotent by operation id, a transaction per operation, version checks, payments rejected), pull with sequence cursor and tombstones, conflicts. |
| Feature flag | `VITE_OFFLINE_SYNC_ENABLED` (on in production), backend `EnsureSyncEnabled` | Works as a kill switch. |

## 2. Why CourtFlex "becomes unusable" offline: tested, not guessed

Test: production builds, service worker on, persistent browser profile, network cut, then reload, direct navigation, and closing and reopening the app with no network (`$S/e2e-repro/offline28.mjs`).

| Area | Result offline |
|---|---|
| Player app: home, open play list and session, bookings, matches, rankings, profile, a match | Loads, refreshes and reopens. Shows saved data with an offline notice. |
| Organizer: dashboard, sessions, **run console**, tournaments, a tournament | Loads, refreshes and reopens. |
| **Owner portal (every page)** | **Unusable.** Only "You're offline. Connect to the internet and try again." |
| **Staff portal, front desk and scorer (every page)** | **Unusable**, same message. |
| Session page, tournament page | One panel on each shows "You're offline… Try again". |
| **Scoring a match** | Every button is disabled: "Scoring waits until you're back online." |
| Open play console actions (check in, call next match, finish, court changes) | Online only. |
| Tournament results and bracket advancement | Online only. |
| Cash payments at the desk | Online only; the backend rejects payment operations from sync on purpose. |

**Root causes**
1. **The venue portal shell needs the network to start.** `ClubLayout` loads the venue with `useClub`, which has no offline copy. When that request fails, the whole portal is replaced by an error. Venue staff, the people running the desk and the courts, lose everything, even pages whose data is cached.
2. **The operational actions don't use the offline queue.** Scoring, the open play console, tournament results and desk payments call the server directly and are disabled offline. The queue functions exist in `module-actions.ts`, but those screens don't call them. Scoring was turned off offline by an earlier decision ("Offline scoring is off"), which this brief reverses.
3. **A few pages' reads have no offline copy**, so one panel fails while the rest works.
4. **Nothing decides which device is in charge of a session offline.** Two disconnected devices could each run matchmaking for the same session and produce two different sets of matches. The brief rightly forbids pretending they stay in step.

## 3. Decisions (approved 25 December 2026)

1. **Offline scoring is on**, reversing the earlier decision. An offline final is provisional until the server confirms it. A second, different final goes to the host or Admin for review. Ratings count confirmed results only, once.
2. **One device holds a session offline.** "Prepare for offline use" gives it the session. Only it runs the queue, matchmaking, courts and brackets offline; other devices are read-only. The host can take it over, and that is audited.
3. **Cash only offline.** Cash received can be recorded with a unique local reference. GCash, Maya and cards stay online only.
4. **Phase by phase.** Each phase ends with tests and a report, then waits for "Start Phase N".

## 4. Plan

Each phase ends with its own tests (Pest, Vitest, production-build browser runs with the service worker on and the network cut) and a short report.

### Phase 1: the venue portal and every operational page open offline (P0)
- Cache the venue, staff list, courts, calendar day, open play list, and today's bookings and payments, using the existing `withOfflineQueryCache`.
- `ClubLayout` falls back to the cached venue, and only blocks when nothing has ever been cached.
- Fix the session-page and tournament-page panels.
- Add a "ready offline" check per role to the browser test.
- Make sure the portal shells and their lazy chunks are cached at sign-in, not only once a page has been visited.

### Phase 2: prepare for offline use and the sync center (P0)
- A **Prepare for offline use** action on the run console, the tournament page and the scorer's court. It downloads the event's full dataset through the existing bootstrap: session, roster, courts, umpires, matches, queue, standings, bracket, and avatars where possible.
- Show what's ready: Offline ready, Downloading, Incomplete, Outdated, Pending sync.
- A **sync center** built on the existing `SyncStatusIndicator`: counts of pending, synced, failed and conflicts, last sync time, Sync now, Retry, storage used, and a list of your own pending changes.

### Phase 3: one device holds a session offline (P0, the conflict safeguard)
- New additive table `offline_session_holds` (session or tournament, user, device, issued, expires).
- **Prepare** takes the hold. The server allows one per event; the host can take it over, which is audited.
- Offline, only the holding device can run matchmaking, the queue, court assignments and bracket advancement. Other devices see the downloaded state read-only.
- The server accepts structural changes to an event only from its holder. A late push from a device whose hold was taken over becomes a conflict for review, never applied silently.

### Phase 4: offline scoring (P0, needs decision 1)
- Scoring screens use the existing `queueOfflineScoreEvent` and `queueOfflineMatchResult`. Every tap is written to IndexedDB first, so it survives a closed app, with the real match rules (points to win, win by, games).
- An offline final is "provisional, waiting to sync".
- Server side: score events are idempotent by event id (already done). The final is checked again with MatchEngine, and a second, different final becomes a conflict for the host or Admin.
- Ratings run only once the server confirms a result, once per match (the existing eligibility rules).

### Phase 5: offline open play on the holding device (P0)
- The run console's check in and out, queue, call next match, auto-matchmaking, court changes, finish match, standings and playoffs run locally on the holder, reusing the existing scheduling logic, and queue operations with dependencies.
- The court umpire stays with the court.
- "Notifications" for other devices are queued and sent when back online; the app won't claim they were delivered.

### Phase 6: offline tournaments and brackets (P1)
- Results and advancement on the holding device, using the existing draw logic, with deterministic advancement.
- On a conflicting result, dependent matches are held until it's resolved.

### Phase 7: desk operations: attendance, provisional bookings, cash (P1, needs decision 3)
- Provisional bookings, already supported, are shown as "waiting for confirmation" on the desk screens.
- Cash payments are recorded offline with a local transaction id, unique on the server. GCash, Maya and cards stay online only.

### Phase 8: conflict review screen, security pass, monitoring, docs (P0 before release)
- Review screen for the host and Admin: local versus server value, device, user, time, reason, dependent operations, and actions, all audited.
- Security pass:
  - nothing secret stored on the device;
  - offline data kept per user and per venue, and cleared or set aside when someone else signs in;
  - limits on sync payloads.
- Monitoring: sync success and failure counts, conflicts, queue size reported by clients.
- Deploy and rollback docs.

**Not in this release:** the local hub (LAN), which is kept as a design note only. A second device can't receive an update with no network, and the app won't pretend it did.

**Migrations:** additive only (the hold table; a unique cash transaction reference if decision 3 is yes). Nothing is dropped or rewritten.

**Dependencies:** none new. Dexie, Workbox and the sync code are already in place.

**Rollback:** each phase gets its own switch under the existing flag. Turning a switch off hides that phase's offline actions. Phase 8 checks that changes already queued stay in IndexedDB and still sync with a switch off, because the brief requires that a flag never strands pending work.

## Phase 1 report: the portals and event pages open offline

**Done**
- **Shared offline read** (`offlineRead` in `packages/api/src/offline/cache-manager.ts`): the last answer to a query is kept on the device, under that query's own key, and shown when the network fails. A real refusal (403, 404 and so on) is never covered up. With offline mode off, nothing is stored.
- **27 portal and event reads use it** (`hooks.ts`, `open-play-hooks.ts`, `umpire-hooks.ts`, `payment-hooks.ts`, `platform-hooks.ts`):
  - the venue, staff, payment methods, platform settings and announcements;
  - members and plans;
  - courts and closures;
  - the calendar and bookings;
  - the day's takings, receipts, ledger, revenue and tournament payments (in the payments table, which is cleared at sign-out);
  - open play teams, leaderboards, playoffs, qualifying, the live match on a court, eligible scorers and umpires;
  - tournament umpires.
- **Left online on purpose:**
  - court availability, so stale slots are never offered as free;
  - subscription and plan screens;
  - personal lists (my payments, organizer court bookings), which aren't stored per user yet; that comes with the Phase 8 security pass.
- **Portal shell** (`ClubLayout.tsx`): starts from the saved venue. When a device has never opened the venue online, it now says so instead of the generic error.
- **Service worker** (`apps/player/vite.config.ts`): a portal page that was never opened online falls back to any saved page of the same portal. It's one app, so it shows the right screen.
- **Portals save themselves** (`packages/features/src/pwa/portal-shell.ts`, called from `apps/portal/src/main.tsx`): on every online start, the owner or staff portal saves its page and the files it loaded. The first visit happens before the service worker takes over, so it was missing before. This is what stopped the scorer's portal opening offline.

**Verified**: production builds, service worker on, a persistent profile, the network cut, then reload, direct navigation, and closing and reopening with no network (`$S/e2e-repro/offline28.mjs`).

| Role | Before | After |
|---|---|---|
| Player: 8 pages | Opened; one panel failed on the session page | All open; the session page is complete |
| Organizer: 5 pages, run console included | Opened; one panel failed on the tournament page | All open; the tournament page is complete |
| Owner: 8 pages, 6 of them never opened online | Nothing opened | All 8 open, and reopen offline |
| Front desk: 3 pages | Nothing opened | All open, and reopen offline |
| Scorer: courts page and Today | Nothing opened | Both open, and reopen offline |

No page showed the browser's connection error, a blank screen or an endless spinner. Every page shows the offline notice.

**Tests**: frontend 323 tests pass, including 4 new ones for the offline read: it keeps the last answer, never answers one query with another's, passes real refusals on, and stores nothing when switched off. Typecheck and lint are clean (the 6 existing warnings), and all four production builds succeed. The backend is unchanged in this phase.

**Still open after Phase 1, planned for later phases**
- A page whose data was never downloaded opens with one panel saying it's offline. Seen on Courts, Payments, Staff, and the scorer's Today page when those weren't opened online. Phase 2's **Prepare for offline use** downloads an event's or venue's data ahead of time.
- Actions are still online only: scoring, the open play console, results and cash. Phases 3 to 7 cover them.
- Not tested on real phones or through HTTPS and Cloudflare; desktop Chrome only.

## Phase 2 report: Prepare for offline use and the sync center

**Done**
- **Backend: download one event in full** (`app/Services/Sync/SyncBootstrapService.php`, `SyncController::bootstrap`):
  - `GET /api/v1/sync/bootstrap?prepare_type=open_play|tournament&prepare_id=…` always includes that event and every one of its matches, whatever the usual date window and list limits (80 sessions, 120 matches).
  - The response adds `prepared: {type, id, updated_at, matches, participants}`, so the device can check it got everything.
  - Only people involved may download an event this way: the people who run it, the venue's staff, its players, its assigned umpires, and Admins. Others get 403, an unknown type 422, a missing event 404. The plain bootstrap is unchanged.
- **Frontend: the prepare service** (`packages/api/src/offline/prepare.ts`):
  - It downloads the event, checks that every match the server listed is on the device, and refreshes the saved data of every page that shows the event.
  - It records readiness per person and per event in IndexedDB and asks the browser to keep the data (persistent storage).
  - States: **Not ready offline**, **Downloading**, **Ready offline**, **Offline data incomplete** (missing matches or a page's data failed), **Offline data outdated** (older than 12 hours, or the event changed since), **Changes waiting to sync** (changes made here for this event).
- **Venue download** (`venueQueries` and `prefetchVenueForOffline` in `hooks.ts`): courts, closures, today's and tomorrow's calendar, and, where the person's permissions allow, the staff list, payment methods and receipts. The screens and the download use the same query definitions, so a download lands exactly where the screen reads it offline.
- **"Offline use" card** (`PrepareOffline` in `packages/features`), with its status and a **Prepare for offline use** / **Update offline copy** button (disabled offline with a note). It appears on:
  - the run console, for organizers and the venue portal alike, unless the session is over;
  - the organizer's tournament page;
  - the umpire board, once per event the umpire works;
  - the venue's Today page.
- **Sync center** (`SyncPanelSheet`): a **Saved for offline use** list with each event's status and when it was saved, plus a **Sent** count. Waiting, not saved, needs your choice, storage used, Send now, retry and conflicts were already there.

**Verified** on production builds with the service worker on (`$S/e2e-repro/prepare29.mjs`):

| Who | Steps | Result |
|---|---|---|
| Owner | Opened only Today online, chose Prepare, then went offline | "Ready offline". Courts, Staff, Bookings and Settings, never opened online, all open offline with their data and no error panels. The sync center lists the venue as Ready offline. |
| Organizer | Prepared the run console and the tournament page | "Ready offline", 5 matches and 6 players; 3 matches and 4 players. Both pages open offline with no errors. |
| Scorer with a court | Prepared their event on the umpire board | "Ready offline", 4 matches and 6 players. |

**Tests**:
- Backend: 4 new tests (a session with 125 matches comes down complete; who may and may not prepare; tournament access; bad requests). Full suite 1,314 of 1,315 pass, 1 skipped.
- Frontend: 5 new tests (ready, incomplete, waiting to sync, outdated by age and by change, each person sees only their own). 328 tests pass.
- Typecheck and lint are clean, and all four builds succeed.

**Notes for later phases**
- Changes already sent stay in the device's queue with no clean-up. Phase 8 adds a retention rule.
- The bootstrap response defines `open_play_matches` twice (the second, identical copy wins). Harmless; it will be tidied in Phase 8.
- The organizer card shows only in the organizer area. Players don't get a Prepare button; their pages already save themselves as they're opened.

## Phase 3 report: one device holds a session offline

**Done**
- **New table `offline_event_holds`** (additive migration `2026_12_25_090000`): event type and id, user, device id and a readable device name (such as "Chrome on Android"), expiry, release time and reason, who ended it.
  - `active_key` is unique while a hold is live, so the database itself allows only one holder per event.
  - A hold is ended, never overwritten, so a take-over keeps the earlier record.
  - It lasts 24 hours (`COURTFLEX_SYNC_EVENT_HOLD_HOURS`), renewed each time the event is prepared.
- **`OfflineHoldService` and `/api/v1/sync/holds`**:
  - `GET` says who holds the event and whether this person may hold it.
  - `POST` takes or renews the hold. Another live holder gets a 409 naming the person and device, unless `take_over` is sent; a take-over ends the other hold and writes `offline_hold.taken_over` to the audit log.
  - `DELETE` releases it.
  - Only people who may run the event online may hold it: the host or venue managers for open play; the organizer, venue managers or Admin for tournaments.
- **The server enforces it** (`SyncPushService`): every queued change is matched to its event (session, participant, open play match, tournament, tournament match).
  - When someone who runs the event sends a change from a device other than the live holder, the change is **not applied**. It's kept as a conflict, `held_by_other_device`, with the holder's details, for review.
  - Score taps and results aren't covered by the hold; Phase 4 has its own scorer rules.
  - A player's own sign-up is never stopped by a host's hold.
  - With no live hold, changes apply exactly as before, so changes queued before this release still go through.
- **Frontend** (`packages/api/src/offline/holds.ts`, `PrepareOffline`):
  - For someone who runs the event, Prepare also takes the hold. It never takes it from another device without being asked.
  - The card says either "This device runs the session offline" or "Ana Cruz runs it offline on Chrome on Windows since … Here it's view-only without internet", with **Run it on this device instead** behind a confirmation.
  - The hold is checked again whenever the card opens online.
  - `isOfflineHolder()` is ready for Phases 5 and 6 to gate the offline console and bracket actions.

**Verified**: a two-device browser test on production builds (`$S/e2e-repro/hold30.mjs`).
1. An Android tablet prepared the session and showed "This device runs the session offline".
2. A Windows laptop prepared the same session and showed "runs it offline on Chrome on Android… view-only".
3. The laptop took over after confirming and became the holder.
4. The tablet, reloaded, showed "runs it offline on Chrome on Windows", online and offline.

**Tests**:
- Backend: 7 new tests (take, renew, held elsewhere; take-over with audit; only people who run it; a change from the wrong device becomes a conflict while the holder's applies; no hold or a lapsed hold changes nothing; release; a player's own sign-up). Full suite 1,321 of 1,322 pass, 1 skipped. The data-model docs list the new table.
- Frontend: 3 new tests (holder, held elsewhere, lapsed hold). 331 tests pass. Typecheck, lint and builds are clean.

**Must be set before deploying** (found in this phase): the production `.env.docker` has `COURTFLEX_SYNC_ENABLED=false` and `COURTFLEX_SYNC_TRACKING_ENABLED=false`. With those off, the live server refuses every sync call:
- changes saved offline are never sent;
- Prepare can't download.

Set both to `true` when this release deploys. The frontend already has offline mode on.

**Note**: `vendor/bin/pint --dirty` also reformatted `database/seeders/ComprehensiveRoleDemoSeeder.php`, an untracked file I didn't write. Only spacing and formatting changed, not behaviour. From now on Pint runs on named files only.

## Phase 4 report: offline scoring

**Done**
- **The scorer keeps scoring without internet**, in the player app and the venue portal alike.
  - Every tap and undo is saved on the device, and so are the match start and the result.
  - The score on screen is replayed with the match's own rules: points to win, win by, best of, rally or side-out.
  - The status line reads "Saved here · 4 taps to send", then "Sending…", then "Score saved".
  - An offline result shows as **provisional until it reaches CourtFlex**, and scoring stops on that device.
- **How the score is worked out** (`packages/api/src/offline/offline-scoring.ts`): the server now sends the match's taps (id, order, side) to people who can score it (`events` in match details, a new optional field, `MatchView::detail`). The device replays the server's taps, then its own unsent ones.
  - A tap the server already has, by id, is never counted twice.
  - Back online, the screen keeps unsent taps on top of the server's score until they arrive, so the score never jumps back.
- **Safe sending**:
  - Each tap goes out with its own id. A tap that reached the server before the connection dropped is sent again from the queue and not applied twice.
  - Taps are chained in order, and the result is chained after the last tap.
  - Every tap from one offline stretch is sent against the tap count when that stretch began, so the server recognises them as the same device's.
  - A tap and its place in the queue are written in one IndexedDB transaction (`queueOfflineScoreEvent`), so a crash can't leave one without the other.

**Bugs found and fixed while building it**
1. **Offline actions never ran.** TanStack Query pauses mutations while the browser is offline (its default "online" network mode), so the offline code was never reached. The scoring hooks now use `networkMode: "always"`. **No other offline-capable hook sets this**: provisional bookings, open play and organizer actions are affected the same way and will be fixed in Phases 5 and 7.
2. **Wrong conflict check.** The server compared a device's starting point with the match's `version` column, which online scoring never moves. Every offline tap on a match with online points could have been flagged as a clash. It now compares tap counts, which is what the app sends. One existing test (`SyncPushPullAndConflictsTest`, the divergence case) assumed the old meaning and was updated to send `0` for a match with no taps; it still checks that a stale device gets a conflict.
3. **Results decided by the score were refused.** They queue with an empty payload, and the push request required a non-empty one, which rejected the whole batch. The rule is now `present` (`SyncPushRequest`).

**Verified** on production builds with the service worker on, as the player-app scorer and the staff-portal scorer (`$S/e2e-repro/score31.mjs`):

| Step | Result (both scorers) |
|---|---|
| Online, then cut the network and tap 4 times | 3-1 on screen, "Saved here · 4 taps to send" |
| Reload offline | Still 3-1 |
| Undo offline | 2-1, 5 taps to send |
| Close the app and reopen it with no network | Still 2-1, 5 taps to send |
| Reconnect | "Score saved"; the server shows 2-1 with 5 taps |

**Tests**:
- Frontend: 5 new tests (continues from the server's score; queued in order, chained, saved together; never counted twice; undo of a server tap; provisional result after the last tap). 336 tests pass.
- Backend: 5 new tests (taps in match details for the scorer only; offline taps after online points all apply; a resent batch adds nothing; a device that missed points elsewhere gets a conflict; an offline result is checked again and a different second result isn't applied). Full suite 1,326 of 1,327 pass, 1 skipped.
- Typecheck, lint and builds are clean.

**Still to note**
- Ratings: offline results go through the same server path as online ones, which already rates a match once and only after it's confirmed (the earlier eligibility work).
- Two devices scoring one match offline: taps from the device that missed the other's points become a conflict for review. Phase 8 adds the screen to review them.
- The result step was verified through tests, not in the browser run.

## Phase 5 report: offline open play on the holding device

**Scope (your choice, 26 December 2026)**: the everyday loop runs offline with fair-queue suggestions. The session's other rotation rules (winners stay, king of the court, round robin, skill-based and the rest) and playoffs resume once back online, and the console says so.

**What works offline on the device holding the session**
- **Players**: check in (from the queue or the players list), rest, return, withdraw.
- **Matches**:
  - **Auto-Match** fills every free court. It takes the longest-waiting players and splits them so that partners from recent matches are paired again as rarely as possible (the server's fair-queue rule).
  - **Add match** with hand-picked players; call, start, record the result (scores or a winner), cancel.
- **Courts and umpires**: assign the scoring mode and umpire per court.
- **On screen**: the courts, up next, the queue and the standings update at once, from the last dashboard the server sent plus the steps taken since. A reload or a reopened app shows the same.
- **Notes**:
  - On the holding device: what works offline, that suggestions use the fair queue, and that the rotation rule and playoffs come back online.
  - On other devices: "view-only on this device until you're back online".
- **Online only, with a clear message**: undoing a check-in, no-shows and removals, moving players up the queue, corrections and result reviews, automation changes, pausing, resuming and completing the session, playoffs.

**How it syncs** (`packages/api/src/offline/open-play-console.ts`, `SyncPushService::handleOpenPlayConsole`)
- Each step is one `open_play_console` change, chained after the previous one.
- The server replays it through **the same controller method** the online console uses (`checkIn`, `restParticipant`, `createManualMatch`, `callMatch`, `startMatch`, `completeMatch`, `cancelMatch`, `assignCourtScorer` and the others). So every rule is checked again: who may run the session, free players, open courts, the scoring rules, umpire clashes.
- A match made offline has a temporary id until the server gives it a real one. Later steps for it are matched up in the same or a later batch.
- Only people who run the session may send these steps.

**The hold now applies online too** (it covered synced changes only in Phase 3)
- The app sends its device id (`X-Device-Id`) with every request.
- While a hold is live, **only the holder's device** can matchmake, change matches or courts, use queue commands, or start, pause, resume or complete the session (`EnsureOfflineHold` on 19 routes). Other devices get a 409 that names the holder.
- Front-desk check-in, rest, return and withdraw stay open to everyone allowed: adding players can't clash.
- **The server doesn't plan matches by itself while a device holds the session** (`AutoPlanner`), except for the holder's own online requests. This includes replaying the holder's offline steps, which already name their matches. Without this, a synced result could free a court, the server would fill it, and the holder's next step would collide.
- Sessions nobody prepared work exactly as before.

**A fix that affects every offline action**: TanStack Query paused changes while offline, so a button could spin until the connection returned. With offline mode on, the player and portal apps now run changes at once (`mutations.networkMode: "always"`): actions that work offline save on the device, and the others say right away that they need the internet. The portal also reads offline-first now, as the player app already did. The old offline participant code, which never ran because of this, was replaced.

**Verified** on production builds with the service worker on (`$S/e2e-repro/console34.mjs`, a clean session with two hand-scored courts and 8 waiting players):

| Step (offline) | On screen |
|---|---|
| Auto-Match | Court 1: players 1–4; Court 2: players 5–8 (longest waiting) |
| Start on Court 1, record 11-6 | Court 1 free, the result counted |
| Auto-Match again | Court 1: players 1, 3 vs 2, 4 (not last game's pairs) |
| Reload | Unchanged |
| **Reconnect** | All 5 steps sent in order. **The server shows exactly the same courts, teams and 11-6 result.** |

Also on the seeded session: an offline match start was saved, survived a reload and synced, and the server shows it in progress.

**Tests**:
- Backend: 4 new tests (the holder's steps replay in order, from making a match to finishing it; another device can't make matches online while the desk can still check people in; the server plans nothing by itself while held but does for the holder; only people who run the session can send steps). The existing open play and hold tests (276) pass unchanged. Full suite 1,330 of 1,331 pass, 1 skipped.
- Frontend: 5 new tests (teams split as the server does; fair-queue suggestions with partner avoidance; a match goes on court, then back in line with games and standings; rest, return, check-in; only the holder can record steps, chained in order). 341 tests pass.
- Typecheck, lint and builds are clean.

**Limits**
- Offline standings count wins and losses only; the session's points rule is applied by the server after sync.
- Offline check-in from the players list was tested through the engine, not in the browser run.
- A late walk-in who never registered can't be added offline; adding players needs the server.

## Phase 6 report: offline tournaments and brackets

**Scope**: knockout draws run fully offline on the device holding the tournament. Round robin and pool matches already exist from the draw, so they're scored offline as in Phase 4. Seeding the knockout from the group tables, and crowning a round robin, resume online, and the page says so.

**What works offline on the holding device**
- **Results move winners on.** A result scored here moves the winner into the next match, on the same side the server would use. The server now sends each draw match's next match and side (`next`, an optional new field).
- **The next knockout match opens here** once both of its players are known, so it can be started, scored and finished offline. This repeats through to the final.
- **Provisional champion.** When the final is scored here, the page shows the champion as decided on this device until CourtFlex confirms it.
- **On screen**: the draw, standings and match pages update at once and survive a reload. A note says what works offline, how many results and matches are waiting to be sent, and that results stay provisional.
- **Other devices** (an umpire's phone, for example) still score their own matches offline. The draw moves on once the server has those results; only the holding device sets up next matches offline.
- **Preparing a tournament now also saves every match of the draw** with its scoring details. Before, a match could be scored offline only if it had been opened online first.

**How it syncs** (`packages/api/src/offline/offline-tournament.ts`, `SyncPushService::handleTournamentConsole`)
- The results go first, as in Phase 4. When the server records them, it moves the winners on and creates the next match itself, using its existing draw logic (`TournamentDraw`). Nothing about advancement is decided by the device.
- One extra step, `tournament_console` / `next_match`, then links the device's local match to the match the server created. It waits for the earlier results.
- **The step is applied only if the server's match has exactly the players the device expected.** If an earlier result came out differently (say an umpire's device recorded the other winner), the step becomes a `bracket_changed` conflict. The local match and every point scored on it are kept on the device for review, and nothing is applied to the wrong match. The review screen comes in Phase 8.
- Only people who run the tournament can send this step.
- No migration; the hold, idempotency and temporary-id handling from earlier phases are reused.

**Verified** on production builds with the service worker on (`$S/e2e-repro/cup35.mjs`, a drawn four-player knockout, the organizer scoring):

| Step (offline) | On screen |
|---|---|
| Score both semifinals 11-0 | Both winners shown in the final, "Up next" |
| Open the final (made on this device), score it 11-0 | Final 1/1; note: 4 results or matches waiting, champion on this device |
| Reload | Unchanged |
| **Reconnect** | 33 points, 3 results and the final's link step all sent. **Server: both semifinals and the final completed, the tournament finished, the same champion.** |

**Tests**
- Backend: 4 new tests:
  - the draw names each winner's next match;
  - semifinals and a final run offline sync in order and crown the champion;
  - when an earlier result differs on the server, the offline final is held as a conflict and its result isn't applied;
  - only organizers can send the step.
- Backend full suite: 1,334 of 1,335 pass, 1 skipped.
- Frontend: 3 new tests:
  - a winner moves to the right side of the next match;
  - on the holding device the final is set up once both semifinals are in, its first point waits for the link step, and the champion follows;
  - another device leaves setup to the server.
- Frontend full suite: 344 tests pass. Typecheck, lint and all builds are clean.

**Limits**
- The knockout seeding from groups and the round robin crown need the internet.
- A knockout match set up offline has no court until it syncs; the server assigns the court then, as it does online.
- Umpire devices don't pre-save their matches when preparing (the organizer's device does). An umpire should open their court's match once while online.
- A `bracket_changed` conflict is kept on the device and recorded on the server, but there's no screen to resolve it until Phase 8.

## Phase 7 report: the front desk offline

**What works offline at the desk** (venue portal, owner and staff)
- **Walk-in bookings.**
  - Times are worked out from the day's saved calendar. Booked time, events, closures and walk-ins already saved on the device are left out. The price is the court's hourly rate, as the server charges walk-ins.
  - The walk-in is saved on the device and shown on the calendar as **"On this device · waiting"**. The booking sheet explains it's waiting for confirmation, and that CourtFlex will check the court is still free.
  - The desk can book any day it prepared (today and tomorrow by default).
- **Cash payments**, on any booking, including a walk-in made offline.
  - Offline, the payment form offers cash only, and the note says GCash, Maya and cards need the internet.
  - The booking's balance and the calendar update at once, with a line saying how much cash is waiting to be sent.
  - Cash beyond the balance is refused on the device.
- **Open play check-in from the desk.** Any device the session was prepared on can check players in offline, not only the device running the session. Online, check-in was already open to every device; it can't clash with the running device. Other console actions stay with the running device, so the same steps from the desk are held for review.
- **Provisional bookings**: on the desk calendar and booking sheet, bookings still pending (a GCash hold, for example) now read **"Waiting for confirmation"**: the court is held, but the booking isn't confirmed.
- **The offline banner** no longer says payments and scores need a connection. It now says what's kept on the device, and that card, GCash and Maya need the internet.

**How it syncs** (`packages/api/src/offline/desk.ts`, `SyncPushService::handleDesk`)
- **Each step is one `desk` change, replayed through the desk's own endpoint.** Walk-ins go through `walkIn` and cash through `recordPayment`. So the court check, staff permissions, what's owed and the receipt email all work as they do online.
- **Cash is the only method sync accepts**, whatever the device sends. The older rule that refuses offline payment confirmations still covers everything else.
- **Each cash payment has a unique key.** The payment endpoint already looks the key up with the booking locked, so cash is recorded once however often it's sent: from a retry, a lost answer or a second sync. A test covers it. No migration was needed; the existing check does what the planned unique reference would have.
- **A walk-in made offline has a temporary id** until the server books it. Cash for it waits for the walk-in and then uses the real id.
- **Nothing to do with money or bookings is dropped.** If the court was taken while the desk was offline, the walk-in becomes a `slot_taken` conflict. Its cash waits on the device instead of being recorded against nothing. If the endpoint refuses the cash (already paid online, or more than is owed), that becomes a `desk_refused` conflict with the reason. Both are kept on the device and recorded on the server for the review screen in Phase 8.
- **Online walk-ins are never queued after a failed send.** A walk-in has no retry key, so the desk saves one offline only when the browser is offline. A send that may have reached the server is never repeated. Cash, which has a key, falls back to the device on a dropped connection.

**Network mode** (planned for this phase): Phase 5 already made every change run at once in the player and venue apps, offline included. Changes that work offline save on the device, and the rest say right away that they need the internet. The remaining offline-capable actions (creating sessions and tournaments offline) already work with that setting, so nothing more was needed.

**Verified** on production builds with the service worker on (`$S/e2e-repro/desk36.mjs`, the seeded front desk account at Riverside):

| Step (offline) | Result |
|---|---|
| New walk-in | Times from the saved day: 10 free; past and booked times greyed out |
| Book a guest, 11:00 | "On this device · waiting" on the calendar; the sheet explains it |
| Record cash | Only Cash offered; the balance shows paid |
| Reload | Unchanged |
| **Reconnect** | Both steps sent. **Server: a confirmed staff walk-in at 11:00 for ₱500, with one ₱500 cash payment.** |

**Tests**
- Backend: 6 new tests:
  - a walk-in and its cash sync as a booking with the payment;
  - cash sent again in a later sync is recorded once;
  - a walk-in whose time was taken is held for review, and its cash isn't recorded;
  - cash the booking no longer owes is held for review, not dropped;
  - someone who doesn't work at the venue is refused;
  - a desk check-in syncs while another device holds the session, and other desk steps are held.
- Backend full suite: 1,340 of 1,341 pass, 1 skipped.
- Frontend: 5 new tests:
  - court times from the saved day;
  - a walk-in shown as waiting, with its cash;
  - cash on a server booking, sent in order with its own key;
  - cash beyond the balance refused;
  - a prepared desk device can check in but nothing else.
- Frontend full suite: 349 tests pass. Typecheck, lint and all builds are clean.

**Limits**
- Offline times use the venue's day hours and the court's hourly rate. A court with its own hours or price rules may show slightly different times or prices offline; the server's are what count when the walk-in syncs.
- Desk check-ins made offline reach the device running the session only once both are online.
- Refunds, adjustments, cancellations and receipt checks need the internet.

## Phase 8 report: conflict review, security, monitoring, deploy and rollback

### Conflict review (`SyncConflictService`, `ConflictResolutionPanel`)
- **Who sees a conflict**:
  - the person who made the change;
  - the venue's staff;
  - **the host or organizer of the event it belongs to** (new);
  - every Admin.
  
  Nobody else sees it. A test covers this.
- **What each conflict shows**:
  - what the change was, in plain words ("Walk-in booking for …", "Cash payment of ₱400.00");
  - why it wasn't applied, and the server's own message;
  - **who made it, on which device and when**;
  - what was done offline next to what's saved now;
  - **the changes waiting on it** (for example the cash taken for a walk-in).
- **What can be done**:
  - **Try again** re-sends the change exactly as the device made it, with everything that waited on it. It runs as the person who made it, through every check a sync makes: permission, the event hold, the court and what's owed. If CourtFlex still refuses it, nothing changes, the conflict stays open and the reason is shown.
  - **Keep what's saved now** and **Hide this** close it without applying.
  - **For desk work these need a note** saying what was done instead ("cash handed back").
  - **Use mine instead** is now offered only where it really applies something: booking notes and points. Before, it was offered for every conflict, and for most kinds it would have closed the conflict without applying anything.
- **Every choice is in the audit log**: who, which conflict, the choice, the note, how many waiting changes were applied, and refused retries too.
- **Devices follow**:
  - The sync sheet now downloads every conflict the person can review, not just their own.
  - Once a conflict is settled anywhere, the device marks its change and the waiting ones **Reviewed**: kept in its history, never sent again.
- **The Admin app** has a new **Offline sync** page (Admins and System Admins) with the same review list.

### Security pass
- **Nothing secret is stored on the device.** Checked: the saved profile is the person's `/me` (no tokens or passwords), payments store no card or account details, and offline cash keeps only amount, reference and key.
- **One person's copy per device (fixed).** Saved pages for matches, events and tournaments were not tied to a person, and signing out cleared only bookings, payments and the profile. Now the device knows whose copy it holds. When someone else signs in, all saved pages, prepared events, holds and conflicts of the previous person are cleared before anything shows. **Their unsent changes are set aside**: they stay on the device under their name and go out only when they sign in again.
- **Sync limits.** Each change may be at most 16 KB (`COURTFLEX_SYNC_MAX_OPERATION_BYTES`), on top of the existing 50-change batch limit. Retry ids are kept within their database columns.
- **History.** Changes accepted (or reviewed) leave the device's history after 7 days. Changes waiting, refused or in conflict are never removed automatically.
- **Download fix.** The offline download listed `open_play_matches` and `open_play_teams` twice in one response. The first copy was always overwritten, so it was removed. The output is unchanged.

### Monitoring
- **Each device reports how much it holds** (waiting, not saved, to review) with its regular connection check. Counts only, no contents; stored on `sync_devices` by an additive migration.
- **The Offline sync page in the Admin app** shows:
  - the last day's changes and the share accepted;
  - what was refused, by kind;
  - open conflicts by reason, with the oldest;
  - devices holding unsent work, marked when not heard from in a day.
  - The endpoint is `GET /api/v1/admin/sync-health`, for Admins and System Admins only.

### Switches for each phase
- `VITE_OFFLINE_FEATURES_OFF` (comma separated: `scoring`, `console`, `tournament`, `desk`) turns off one phase's new offline actions in the apps. `VITE_OFFLINE_SYNC_ENABLED=false` still turns off everything.
- **A switch never strands work.** Changes already saved on a device stay there and still sync; only new offline work of that kind stops. A test covers it.

### Verified in the browser (`$S/e2e-repro/review37.mjs`, production builds)

| Step | Result |
|---|---|
| Desk books a walk-in offline and takes cash; meanwhile someone books the same time online | Device: walk-in in conflict, cash waiting |
| Desk opens the review | "Walk-in booking for Review Walk In", the reason, Fred Desk, the device and time, both sides, "1 change is waiting on this: Cash payment" |
| Keep without a note | Asks what was done instead |
| Try again while the time is taken | "That slot is no longer available." The conflict stays open |
| The other booking is cancelled, then Try again | Saved: **one confirmed walk-in, one cash payment**; both choices in the audit log |
| Admin opens Offline sync | Counts, reasons and devices shown |

That run found one more problem, now fixed and tested: the waiting cash stayed queued on the device after the review sent it from the server. A second charge was impossible (the payment key stops it), but the device would have kept re-sending.

### Tests
- **Backend**: 9 new tests:
  - review details, retry refused, then accepted with its waiting cash;
  - notes required for desk work, and no forcing it through;
  - who sees and settles;
  - Admin sync health, and only for Admins;
  - the change size limit.
  - The existing conflict and sync tests pass unchanged. Full suite: 1,348 of 1,349 pass, 1 skipped.
- **Frontend**: 7 new tests:
  - someone else signing in clears the copy and sets work aside;
  - history clean-up;
  - feature switches;
  - settled conflicts close on the device;
  - the review panel's details and its note requirement.
  - Full suite: 356 tests pass. Typecheck, lint and all four app builds are clean.

### Deploy (needs your approval; nothing has been deployed)
1. **Back up the production database.**
2. **Backend**: deploy the code, then run `php artisan migrate --force`. Two additive tables or columns from this brief: `offline_event_holds` and the `sync_devices` queue report. Both roll back with `migrate:rollback`, and nothing existing is changed.
3. **Backend `.env`** (currently off in production):
   - `COURTFLEX_SYNC_ENABLED=true`
   - `COURTFLEX_SYNC_TRACKING_ENABLED=true`
   - Optional: `COURTFLEX_SYNC_EVENT_HOLD_HOURS` (24), `COURTFLEX_SYNC_MAX_OPERATION_BYTES` (16384).
   - Then run `php artisan config:cache`.
4. **Frontend**: build with `VITE_OFFLINE_SYNC_ENABLED=true` (already set) and, if wanted, `VITE_OFFLINE_FEATURES_OFF`. Deploy the four apps.
5. **Afterwards**:
   - Hosts and desks should press **Prepare for offline use** again on their events and venue. Copies made before the update aren't tied to a person, so they're cleared on first sign-in.
   - Watch **Admin → Offline sync** for the first days.

### Rollback, from lightest to heaviest
1. **One feature misbehaving**: rebuild with it in `VITE_OFFLINE_FEATURES_OFF`. Queued work still syncs.
2. **All offline actions**: rebuild with `VITE_OFFLINE_SYNC_ENABLED=false`. The apps behave as before this brief. Changes already on devices stay in their storage until offline sync is turned back on.
3. **Server stops accepting sync**: set `COURTFLEX_SYNC_ENABLED=false`, then `config:cache`. Devices keep their changes and retry later; nothing on them is deleted.
4. **Code rollback**: deploy the previous release, then `php artisan migrate:rollback --step=1` for the queue report columns (the hold table only if going back before Phase 3). The data in them is only holds and counts.

### Limits
- A conflict a device recorded before this update has no "waiting" list (the link to waiting changes is stored from now on). Try again still works on it.
- Device reports update with each connection check, so the Admin page can lag a minute behind.
