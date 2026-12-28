# Open Play and Tournament revamp: Phase 0 audit and plan

28 December 2026. Audit only: no application code was changed. "Probe" means it was run against the real services in a temporary test, since removed.

## 1. Summary

Most of the brief already exists. Three things are missing and shape the rest of the work: **hosting without a court booking**, **external venues**, and **skill groups with their own courts and queues**. The round-robin scheduler needs replacing, and the audit found four live defects in matchmaking and check-in.

## 2. Defects found

| # | Severity | Defect | Evidence |
|---|---|---|---|
| D1 | **Critical, default format** | **Fair Queue stops making matches.** Repeat penalties push every option's score below zero, and `FairQueueStrategy` discards options that aren't above zero (`PHP_FLOAT_MIN` is the smallest positive number, not the lowest). A court sits empty while players wait. | Probe, table below |
| D2 | High | **"Skill based" ignores skill.** The queue is loaded without players' profiles, so everyone counts as "unrated" and shares one group. | Probe: 4 beginners and 4 advanced players on 2 courts gave two mixed matches |
| D3 | High | **"Round robin" never rotates partners.** Players are paired by ID, always the same way. It doesn't read the host's registered fixed teams, and pairs can shift when someone is on court. | Probe: 8 players, 6 matches, 1 partner each |
| D4 | High | **Starting a session checks in everyone who registered**, including people who never arrived. They get called to matches. | Probe: 3 of 3 absent players queued |
| D5 | Medium | When a real skill group is short, "Skill based" fills the court by mixing groups without telling the host. | `SkillBasedStrategy`, by reading |
| D6 | Medium | A player promoted from the waitlist isn't notified. | No notification in either promotion path |
| D7 | Medium | Open play discovery loads the newest 500 sessions with all participants, then filters in PHP. No pagination, and sessions past 500 disappear. | `OpenPlaySessionController::index` |
| D8 | Low | "Private" covers a session's live board only. The session still appears in the public list. | Probe |
| D9 | Medium | Tournament receipts are stored in the database as images of up to 7 MB and sent inside the organizer's tournament page, which is also saved for offline use. | `TournamentController::registerEntry`, `CompetitionView` |

**D1 measured** (doubles, everyone rejoining the end of the line after playing):

| Players | Courts | Full rounds before a free court is left empty |
|---|---|---|
| 4 | 1 | 3 |
| 5 | 1 | 5 |
| 6 | 1 | 8 |
| 8 | 1 | 14 |
| 8 | 2 | 7 |
| 12 | 3 | 10 |
| 16 | 4 | 12 |

## 3. How it works today

**Architecture.** Laravel 13 API; React apps for player and organizer, venue portal and Admin, sharing `packages/api`, `features` and `ui`. Live screens poll every 3 to 15 seconds. Broadcast events exist, but the connection is `log`, there are no channel rules, and neither side has a websocket library, so nothing is pushed.

**Open play.** Create (one 5-section form) → optional venue approval → register or waitlist → pay the host → check in → automatic matches from **one queue per session** → score → standings → optional playoffs → complete.

**Tournament.** Create → register → pay → start (draw made from ratings) → score → winners advance → podium. The app offers single elimination, round robin and pools plus knockout. A second, fuller bracket module supports double elimination, but no screen uses it.

**Booking dependency.** `OrganizerCourtBookings` makes club and personal hosts hold a confirmed, settled booking covering every court for the whole event. It's enforced on creating, moving, publishing, registering and starting, in both modules and both forms. It was added on purpose in December ("M1" in `PRODUCTION_ENHANCEMENT_AUDIT.md`) and has 14 tests. **This brief reverses it.**

**Database dependency.** `open_play_sessions.tenant_id` and `court_id`, `tournaments.tenant_id`, and `courts.tenant_id` and `facility_id` are all required. About 100 lines in 18 files read an event's venue. Umpires, court status and matches all point at `courts`.

## 4. Gap analysis

Status: ✅ done, 🟡 partial, ❌ missing, 🔴 broken.

| Brief phase | Status | What exists | What's needed |
|---|---|---|---|
| 1 Events without booking | ❌ | Optional link table `event_court_bookings` | Make it optional; external venues; court requests |
| 2 Creation wizard | 🟡 | 5-section form, drafts, playoffs setup | Steps, cover image, co-hosts, recurring events, duplicate, per-court setup |
| 3 Public discovery | 🟡 | Public pages, search, level filter | Pagination; date, distance, price, slots and format filters; true private events (D7, D8) |
| 4 Registration and approval | 🟡 | Locked capacity, one entry per player | Host approval, guests, substitutes, preferred group |
| 5 Waitlist | 🟡 | Automatic promotion under lock | Per-group lists, notification, expiring offers, manual promotion |
| 6 Direct host payments | ✅ | GCash, Maya, cash; confirm, reject, refund; ledger; no platform-held funds | Bank transfer, payment deadline, private receipt files (D9) |
| 7 Participants and check-in | 🟡 | Check-in, no-show, rest, withdraw | Tabs, replacement, fix D4 |
| 8 Skill-based courts | ❌ | One level per session | Per-court levels and overrides |
| 9 Skill grouping | 🔴 | Profile level: beginner, novice, intermediate, advanced, pro | Groups, host override, assignment modes (D2, D5) |
| 10 Round-robin engine | 🔴 | See D3 | New scheduler and preview |
| 11 Independent queues | ❌ | One queue | A queue per group |
| 12 Dynamic queue | 🟡 | 8 rotation rules, rest, overrides | Fix D1 |
| 13 Live courts | ✅ | Court dashboard, up next, reassign | Pause a court, move players between groups |
| 14 Persistent referees | ✅ | Umpire stays on a court for the event, both modules; repeat-safe notices with match links | Works on external courts |
| 15 Live scoring | ✅ | Tap scoring, undo, corrections, disputes, repeat-safe finish | Score cap, per-court rules |
| 16 Match progression | ✅ | Locked, repeat-safe; next match planned | Follow a schedule in round robin |
| 17 Standings | 🟡 | Session leaderboard, tie-breakers | One per skill group |
| 18 Open play playoffs | 🟡 | Single and double elimination, seeding, third place, final reset | Per skill group |
| 19 Tournaments | 🟡 | Draws, advancement, umpires, offline | Venues as in 1; divisions; double elimination on screen |
| 20 Rankings | ✅ | ELO, 2-match minimum, area scopes, casual excluded, corrections | Keep; regression tests only |
| 21 DUPR | 🟡 | Full client, off by default | **Blocked**: no key, and the API address and format are unverified |
| 22 Chat and notices | 🟡 | Notification inbox, sharing | Event discussion, missing notices |
| 23 Completion | ✅ | Completion, history, audited corrections | Final report |
| 24 UI | 🟡 | CourtFlex design system | New screens only |
| 25 Real time | 🟡 | Polling | Works today; push needs a websocket server (section 8) |
| 26 Offline | ✅ | 8 phases finished today | Extend to groups and schedules |
| 27 to 32 | Ongoing | 1,348 backend and 356 frontend tests pass | Applied in every stage |

**Ranking rule (brief phase 20 asks).** A player's first rated match counts toward the minimum but doesn't move their rating. The second one does, and ranks them. This stays as it is.

## 5. What Reclub documents

Read on its public site and FAQ only. Nothing was copied.

| Documented | Not documented |
|---|---|
| Request to join; optional auto-approve | Venue handling, or any booking requirement |
| First-come waitlist; top entry promoted when someone drops (with auto-approve) | Payment deadlines or expiring waitlist offers |
| Host can add a non-app player ("reserve") | Private meets, co-hosts, meet chat |
| Receipt images; mark paid and checked in; no in-app payments | Who receives the money |
| Courts assigned by skill level | Automatic assignment, or separate queues |
| Round robins: singles, rotating partners, fixed pairs; up to 8 courts and 24 players | Number of rounds, tie-breakers, fairness rules |
| Scoring by referee or coach, or by players if allowed | Offline use |
| Recurring weekly meets | |
| Bulk DUPR submission by approved hosts, all players linked | |

The items on the right follow your brief, not Reclub.

Sources: [pickleball.reclub.co](https://pickleball.reclub.co/), [FAQ](https://pickleball.reclub.co/faq), [For organizers](https://pickleball.reclub.co/for-organizers), [Waitlisted in a meet](https://help.reclub.co/hc/reclub-help/articles/1765846690-waitlisted-in-meet), [Meets](https://reclub.co/platform/meets), [Competitions](https://reclub.co/platform/competitions), [Casual round robins](https://pickleball.reclub.co/videos/v/create-casual-round-robins), [DUPR](https://pickleball.reclub.co/videos/dupr).

## 6. Proposed design

**External courts are ordinary `courts` rows that belong to an event, not a venue.** `tenant_id` and `facility_id` become optional, and an event reference is added. Matches, umpires, scoring, court status and offline keep working unchanged, because they all point at `courts`. Venue pages, booking and plan limits select by venue, so event courts stay out of them; tests will enforce that.

| Change | Type |
|---|---|
| `event_venues`: name, address, barangay, city, province, country, coordinates, map link, instructions | New table, one per event |
| `courts`: optional venue; `event_type`, `event_id` | Relax and add columns |
| `open_play_sessions`, `tournaments`: optional `tenant_id`, `court_id`; `venue_mode` | Relax and add columns |
| `open_play_court_allocations`: allowed levels, rating range, capacity, rule overrides, request status | Add columns (already one row per event court) |
| `event_skill_groups`, plus a group on participants and matches | New table and columns |
| `open_play_participants`: optional user, guest name, approval, event level and who set it | Relax and add columns |
| `open_play_rounds` and a seed, for generated schedules | New table |
| `event_cohosts`, `event_series`, `event_messages` | New tables |

- **Rollback:** additions reverse cleanly. A relaxed column can't become required again once external events exist, so rolling back means turning the feature off, not reversing that migration.
- **Existing events** keep their venue, courts, bookings and history. A session without groups behaves as one "all levels" group.
- **The older skill words stay**: beginner, novice, intermediate, advanced, pro. "Expert" and "Professional" from the brief both map to **pro**, so there's one scale.
- **Scheduler:** hard rules first (one match per player and court at a time, skill, court availability), then even games, partners, opponents and rest. A stored seed gives the same schedule every time. Impossible setups are explained, never forced.
- **Offline:** registration limits, payments, official results and rankings stay with the server, as now.

## 7. Delivery stages

The 32 phases become 9 stages. Each ends with migrations, tests, a browser run, a report here, and your go-ahead. Security, authorization and existing tests are part of every stage.

| Stage | Brief phases | Delivers |
|---|---|---|
| **1** | 1, 12 (part) | Fix D1 to D6. Host without a booking; external venues; optional booking link; court requests. Open play and tournaments |
| **2** | 8, 9, 11 | Courts by skill level, groups, independent queues, automatic, manual and hybrid assignment, transfers |
| **3** | 10, 16 | Round-robin scheduler: rotating, fixed, singles; preview; regenerate unstarted rounds |
| **4** | 2 | Step-by-step wizard, cover, co-hosts, recurring, duplicate |
| **5** | 4, 5, 6, 7 | Approval, guests, waitlist offers, receipt files, participant tabs |
| **6** | 13, 15, 17, 18 | Standings and playoffs per group, score cap, court pause |
| **7** | 19 | Tournament divisions, court rules, double elimination |
| **8** | 3, 22, 23 | Discovery filters and pagination, private events, discussion, final reports |
| **9** | 20, 21, 25, 26, 29 to 32 | Offline for groups and schedules, DUPR status, benchmarks, security review, your 32-player acceptance test, deploy and rollback guide |

Skill groups come before the wizard so the wizard is built once, around finished options.

**Acceptance for stage 1**
- An organizer creates, publishes and runs a session and a tournament at an external venue with no booking. No booking or charge is created.
- At a registered venue, a court is held only once the venue approves or a valid booking is linked. Two hosts can't get the same court.
- A 4-player and a 16-player session play 30 rounds without a court left empty.
- Absent players aren't called.

## 8. Decisions, risks and blockers

**Decision needed: registered venue, no booking.** Recommended: the host picks courts and publishes. The event shows "Waiting for the venue", the courts stay open to other bookings, and the venue approves or declines. Approval confirms the courts. A linked valid booking skips the wait. Players can see the event but can't register until courts are confirmed.
- This keeps venues in control of their courts and income.
- The alternative, confirming at once whenever a court is free, would let organizers hold courts without paying.

**Rule changes this brief makes** (existing tests will be rewritten and listed in each report)
- Organizers no longer need a booking (14 tests in `OrganizerCourtBookingTest`, plus `ReleaseScenariosTest`).
- Starting a session no longer checks everyone in.
- "Skill based" no longer mixes groups unless the host allows it.

**Blockers**
- **DUPR** needs API access, credentials and official documentation from DUPR. Until then it stays off and says so.
- **Push updates** need a websocket server and a library on each side, which needs your approval. Polling already covers the live screens, so I recommend keeping it.

**Risks**
- **Uncommitted work:** 314 changed files in each repository, including all of the offline work, are not committed. A mistake during a revamp this size would be hard to undo.
- **Venue-less events** touch about 100 lines that assume a venue. Each is checked in stage 1.

## Stage 1 report: matchmaking fixes and hosting without a booking

Approved 28 December 2026, with venue approval required.

### Defects fixed

| # | Fix |
|---|---|
| D1 | **Fair Queue no longer stops.** The best available match is always made, however often players have met. The player first in line is always in the next match. Tested for 30 rounds at 4, 6, 8 and 16 players: no court left empty, and games stay within 2 of each other. |
| D2, D5 | **"Skill based" uses players' levels** and doesn't mix them. When too few of one level are waiting, the host is told and can add a match by hand. Mixing needs the session's `allow_mixed_skill` setting, which has no screen until Stage 2. |
| D3 | **Round robin rotates partners**: everyone partners everyone once. Fixed partners uses the host's registered teams, each playing every other once. The full schedule with preview comes in Stage 3. |
| D4 | **Starting a session no longer checks everyone in.** Only checked-in players are queued; others join when they check in. The start message says so when nobody is checked in. Players who haven't arrived, or are waitlisted, also stay out of automatic playoffs. |
| D6 | A player promoted from the waitlist is notified. |

Also fixed: a court removed from a running session kept getting matches, and a session for more than 64 players couldn't be edited.

### Hosting without a booking (open play and tournaments)

| Where | What happens |
|---|---|
| **Somewhere else** | The host adds the name, address, optional map link and pin, directions, and up to 20 named courts. Registration opens at once. The form says CourtFlex doesn't reserve the place. |
| **CourtFlex venue, with a booking** | As before: a valid booking for the whole time holds the courts. |
| **CourtFlex venue, without one** | The event waits for the venue. Players can see it but not register, and it can't start. The courts stay open to other bookings. |

- **The owner and managers are notified** and approve or turn it down with a reason. Two events can ask for the same court; the first one approved gets it, checked under a lock.
- **Booking the courts while waiting** ends the wait.
- **Moving an event** past its booking or approval asks the venue again. Registered players keep their places. A running session can't be moved into waiting.
- **After a refusal**, a tournament can change its time or move to an outside place. A refused session is closed, as before, so the host creates a new one.
- **Drafts** ask the venue only when published.
- **No booking, charge or payment is ever created.** The estimated court fee on outside sessions is still shown, and is settled between host and venue as before.

An event's own courts are ordinary court records with no venue. They can't be booked, listed or opened as a venue court, and they're deleted with the event.

### Tests rewritten for the approved rule changes
- `OrganizerCourtBookingTest`: "cannot create without a booking" is now "waits for the venue"; unusable bookings now lead to a request; moving past a booking now asks again. The other booking tests are unchanged.
- `ReleaseScenariosTest`: one step expected the old refusal.
- `AutoPlanTest`: starting a session now needs checked-in players, and an absent player isn't called.

### Verified
- **Backend:** 1,375 of 1,376 tests pass, 1 skipped, 27 more than before this stage (mostly `MatchmakingRulesTest` and `EventVenueTest`). The 102 tournament and venue tests were run again after a last small change (the end time on tournaments).
- **Frontend:** 360 tests pass. Typecheck and lint are clean.
- **Browser**, on production builds: outside session created, seen with directions by a player, and started; session and tournament requested, approved by the owner, then open to players; the form at 360 px wide has no sideways scroll.
- **Migration:** run, rolled back and run again on a copy of the local database, with every row kept. Docker wasn't running, so it was **not run on MySQL**. The MySQL statements were generated and checked by reading.

### Migration and rollback
`2026_12_28_100000_add_event_venues_and_court_requests`: one new table, new columns, and an optional venue on courts, sessions and tournaments. Rolling back removes the additions but leaves the venue optional, so events at outside places aren't lost.

### Limits
- **Venues** can't host their own events elsewhere yet; only organizers and clubs can.
- **Location** is typed or pasted; there's no map picker.
- **Outside events need a connection to create.** Running them offline works as for any event.
- **All times are Manila time** for outside places.

## Stage 2 report: skill groups with their own courts and queues

The host can split a session into skill groups. Each group has its own courts and its own line, and plays at its own pace. A session without groups works as before, in one line.

### What the host controls (Groups tab)

| Setting | How it works |
|---|---|
| **Levels** | One, several or all of the existing five levels. |
| **Courts** | One or more. A court belongs to one group at most. A court in no group is used only for matches added by hand. |
| **Limits** | Most players, games per player, and a CourtFlex rating range. A rating counts only after a rated match in that format. |
| **Rules** | Matchmaking format, score (11, 15 or 21), win by 1 or 2, and notes for players. Left empty, the session's setting applies. |
| **Automatic matches** | Can be turned off for one group. |
| **Placing players** | *Suggest, I confirm* (the default), *Place players for me*, or *I place everyone*. |
| **Mixed matches** | Off by default, and only for matches added by hand. This is the screen for `allow_mixed_skill` promised in Stage 1. |

### Rules the server enforces
- **Groups are never combined automatically.** A group that is short of players keeps its court waiting. The host sees how many are needed and which other groups take the same levels.
- **A player who fits no group stays out of matches** until placed. With automatic placing, the host is also notified once.
- **Placing someone where they don't fit needs a reason**, which goes in the audit log.
- **A level set by the host** applies to that session only. Profiles and ratings don't change.
- **Players can ask for a group** they fit when registering. The host decides.
- **A player in a match can't change groups**, and a group with an unfinished match can't be removed.
- **Splitting a session that is already running:** players already called finish that match. Matches planned but not called, including ones added by hand, are cancelled and those players go back in line. The browser check exposed this gap; it is fixed and tested.

### Offline
Auto-Match on the device running the session fills each court from its own group, counts places per group, and refuses mixed matches by the same rules. Changing groups or moving players needs a connection. Offline group rules are covered by unit tests, not by a browser run without internet.

### Verified
- **Backend:** 1,395 of 1,396 tests pass, 1 skipped, on the final code. 20 of them are new, in `SkillGroupsTest`. No existing test was changed for this stage.
- **Frontend:** 364 tests pass, 4 of them new. Typecheck is clean and lint has no errors (6 older warnings). All four apps build.
- **Browser**, on a production build: groups set up, suggestions accepted, a player moved with a reason, and a player registering and seeing the groups. No sideways scroll at 360 px on the four screens checked.
- **Reruns:** with the test suites running at the same time, the browser check failed twice (server timeouts, 502) and one portal run stopped at 269 of 272 tests. Both passed when rerun with little or nothing else running.

### Migration and rollback
`2026_12_28_140000_create_open_play_groups_table`: one new table, and new optional columns on session courts, matches and participants. It was run, rolled back and run again on a new scratch SQLite database. It was **not run on MySQL**; those statements were generated and read. Rolling back removes the groups and keeps sessions, players and results.

### Limits
- **Playoffs, standings and the manual rounds board** aren't split by group. Generating a bracket or filling rounds is refused while a session has groups. Planned for Stage 6.
- **Stage 3:** round schedules per group. **Stage 5:** a waitlist per group. **Stage 6:** score cap and pausing a court.
- **Not built:** singles and doubles in one session, a match time limit, and an assigned coach (the notes field can name one).
- **DUPR range** stays blocked until DUPR access exists.

## Stage 3 report: round-robin schedules

The host can plan the rounds of a session, or of each skill group, before play. While a schedule is active, automatic matches come from it instead of the queue. A session without a schedule works as before.

### What the host can do (Schedule tab)

| Step | How it works |
|---|---|
| **Plan** | By rounds, by games per player, or everyone meets once (singles and fixed teams). Match and break minutes are set per schedule. |
| **Format** | Follows the session: rotating partners, fixed teams or singles. |
| **Preview** | Shows players, courts, rounds, matches, games and rests per player, court use, time needed, warnings and every match. Nothing is saved. |
| **Shuffle** | Draws another schedule. The seed is stored: the same players, courts, results, settings and seed always give the same schedule. |
| **Rebuild the rest** | Replaces only matches that haven't started. Results and matches on court stay and count toward even games. |
| **Skip, put back, call now** | For single matches. |
| **Start each round together** | Off by default, so each court goes on as soon as it is free. |

Players see the schedule on the session page, with their own matches marked. The live board shows progress, and warns the host when someone on the schedule left or a checked-in player isn't on it.

### Rules the server enforces
- **Hard rules first:** nobody plays twice in a round, no court is used twice, nobody passes the game limit, and a group uses only its own players and courts. After that come even games, rest, different partners and different opponents.
- **Impossible settings are refused** with the reason and, where one exists, a choice that works. Examples: too few players, games that can't come out even, not enough time.
- **A preview can't be saved** if players, courts or results changed since it was made.
- **Each planned match gets one official match record** when it goes to a court.
- **A match starts only when all its players are here, free and rested.**
- **A slow court doesn't hold up the others:** a match may come forward from the next two rounds to fill an empty court.
- **Limited profiles** show other people a first name and no photo.
- Creating, rebuilding and removing a schedule is recorded in the audit log.

### Verified
- **Backend:** 1,446 of 1,447 tests pass, 1 skipped, on the final code. 51 are new: 28 for the generator (4 to 48 players, up to 12 courts) and 23 for schedules. No existing test was changed.
- **Frontend:** 364 tests pass; none are new, so the new screens are covered by the browser check only. Typecheck is clean, lint has no errors (6 older warnings), and all four apps build.
- **Browser**, on a production build, with one line of 14 players on 3 courts: an impossible plan and its suggested fix, shuffle, save, skip, a result bringing on the next match, rebuild and remove. No sideways scroll at 360 px. Group schedules, fixed teams and singles were covered by backend tests, not in the browser.
- **Speed:** the generator alone takes about 1.3 seconds for 100 players on 25 courts, and about 6 seconds for 100 singles players all meeting once (more rounds than a schedule may have).

### Problems found and fixed while testing
- A free court could stay empty when both next matches needed someone from a slow court.
- The schedule showed full names of players with a limited profile.
- The preview didn't say that matches already called from the queue finish first.

### Migration and rollback
`2026_12_28_160000_create_open_play_schedules_tables`: two new tables, no change to existing ones. Run, rolled back and run again on a scratch SQLite database. It was **not run on MySQL**; those statements were generated and read. Rolling back removes schedules and keeps matches and results.

### Limits
- **Offline:** the device running the session suggests lineups from the queue, not the schedule. The schedule continues once online. Planned for Stage 9.
- **A schedule has at most 60 rounds** and must fit the time left in the session.
- **After a player leaves or arrives,** the host rebuilds; it doesn't happen by itself.
- **Moving a player between groups** leaves their old matches marked as "Can't be played" until the host rebuilds.
- **Standings and playoffs per group** come in Stage 6.

## Stage 4 report: step-by-step setup, co-hosts, copies and repeats

The one long session form is now eight steps, in the player app's organizer area and in the venue portal. No court booking is needed first, and nothing is booked or charged by creating a session.

### The steps

| Step | What the host sets |
|---|---|
| **Event** | Host, name, type, description, rules, cover photo, co-hosts, members only |
| **Schedule** | CourtFlex venue or any other place with address, map pin and directions, an existing booking, date and time, weekly or every 2 weeks |
| **Courts** | Courts checked against the venue's schedule, or named by the host |
| **Players** | Most and fewest players, registration deadline, level, skill groups with their courts, limits and rating range |
| **Format** | Rotating partners (default), fixed partners, singles round robin, dynamic queue, casual, open play with playoffs |
| **Scoring** | Points, win by 1 or 2, who makes the matches, games in a row, rest, rankings, playoffs |
| **Payments** | Fees and refund policy. Payment methods, instructions and QR codes still come from the host's or venue's saved ones. |
| **Review** | Every answer, what's missing, warnings, then Save draft or Publish |

A step can't be passed until it is filled in. A field the server refuses opens the step it is on.

### Co-hosts, copies and repeats
- **Co-hosts** (up to 10) check players in, run courts, groups and schedules, record scores, and start, pause and finish the session. They can't edit the setup, cancel, delete, copy, change co-hosts or handle money. The server enforces this. They don't need an organizer account.
- **Duplicate** makes a draft or published session on another date, or several dates. Courts can be checked first.
- **Each repeat date is its own session**, with its own players, payments, attendance and results. Dates that clash are listed with the reason; the others are created.
- **Drafts** are seen only by the people who run them and don't hold courts. Courts are checked again on publishing.

### Changes to existing behavior
- New sessions start as a **round robin with rotating partners**. The form used to start on the fair queue. Existing sessions keep their format.
- The message for a taken court now ends with "Choose another court or time before publishing."

### Problems found and fixed
- Editing a session reset its match format, automation, rest and playoff settings to the defaults.
- Play mode and team mode were never sent to the apps, so editing reset those too.
- A session created offline lost its match format, automation and playoff settings when it was sent.
- A skill group naming a court that wasn't in the session was dropped without a word. It is now refused.

### Verified
- **Backend:** the full suite passed on the final app code: 1,477 of 1,478, 1 skipped. One more test, for a session set up offline, was added afterwards and passes with the other 31 new ones.
- **Frontend:** 376 tests pass (89 shared, 12 player, 275 portal); 12 are new. Typecheck is clean, lint has no errors (6 older warnings), and all four apps build.
- **Browser**, on a production build of the player app: all eight steps at an outside venue with a photo, a co-host, two groups and three weekly dates; editing; duplicating to a draft and publishing it; and a co-host without an organizer account opening the console. No sideways scroll at 360 px.
- **Not checked in the browser:** the venue portal's form, a session at a CourtFlex venue, and repeat dates that clash. The portal shares the same form; the server rules have backend tests.
- **Playwright specs:** the two that create sessions in `e2e/open-play.spec.ts` were rewritten for the steps. They were **not run**.

### Migration and rollback
`2026_12_28_180000_add_event_setup_to_open_play_sessions`: five empty-by-default columns on `open_play_sessions` and a new `open_play_cohosts` table. Run, rolled back and run again on a scratch SQLite database. It was **not run on MySQL**; those statements were generated and read. Rolling back loses covers, rules, refund policies, minimums, the link between repeat dates and co-hosts. Sessions, players and results stay.

### Limits
- **Offline:** drafts, cover photos, repeats, copies and outside venues need a connection. A session at a CourtFlex venue can still be created offline, with its rules and groups.
- **The fewest players** is shown to players; the session isn't cancelled by itself.
- **Umpires** are still assigned from the Courts and queue tab.
- **Later stages:** approval, guests, waitlist offers and payment deadline (5), score cap and match time limit (6), steps for tournaments (7), private and invite-only sessions (8).

## Stage 5 report: approval, guests, waitlist offers and receipts

Hosts can now decide who gets in, let players bring guests, offer spots to the waitlist for a limited time, and set a time limit for paying. Unless a host changes these settings, a session works as it did before: first come, first served, and the next person waiting moves in.

### What the host sets (Players and Payments steps)

| Setting | Choices |
|---|---|
| **Who gets a spot** | First come, first served (default), or the host approves each player |
| **When a spot opens up** | Move the next player in (default), offer it for a set time, or the host chooses |
| **Guests each player can bring** | None (default) up to 4 |
| **Only players at this level** | Off by default |
| **Time to pay** | No limit by default. When the time runs out, the spot goes to the next player. |

### Running the list
- **Six tabs:** Requests, Confirmed, Waitlist, Checked in, No-show, Cancelled. "More" on a player shows registration, payment, attendance, level, CourtFlex rating, DUPR ID, group and court.
- **The host can** approve or decline with a reason, add a guest, replace a player, offer or give a spot, and reorder the waitlist. These actions are in the audit log.
- **Skill groups** have their own waitlists. A player who picks a full group waits for that group.
- **Before you start** lists missing players, check-ins, unpaid fees and players without a group. These are warnings. Only having no court stops the start.

### Payments and receipts
- **Receipts are private files**, opened only by the payer and the people who handle that event's money. This covers open play and tournaments. Older receipts stay where they are stored and open through the same check.
- **A rejected payment** shows the reason, and the player can send another receipt.
- **The Payments sheet** has totals, search, filters, pages and a spreadsheet download. CourtFlex keeps the record, not the money. Subscription payments weren't touched.

### Rules the server enforces
- Registration, payment and attendance are three separate statuses. "Approved" means the spot is held and the fee is still due; "Confirmed" means nothing is owed.
- Capacity, deadline, group and duplicates are checked under a database lock. Guests and offered spots count toward capacity.
- An unpaid spot is never released after the start, or while a payment is waiting for an answer.
- Matches with a guest are scored by hand and don't count in rankings.
- Co-hosts can't handle money.

### Changes to existing behavior
- New players no longer get ahead of people already waiting.
- Raising the capacity or a group's limit moves the waitlist up at once.
- A declined player can't ask again. The host can still approve them later.
- A missed offer takes the player off the waitlist.
- Payers are now told when a payment is confirmed or rejected.

### Problems found and fixed
- Adding back a player who had left would have failed on a duplicate record.
- In a player's details, Remove, Replace and similar buttons did nothing: the closing panel also closed the next one. Fixed in the shared panel, which every app uses.
- A player couldn't open their own tournament receipt.
- A session created offline would have lost the new join settings.
- One spot counter ignored spots held for an offer.

### Tests changed
- `OrganizerPaymentMethodsTest`: four checks expected the receipt image inside the record. They now expect a private file.
- `PaymentOwnershipTest`: used an unreadable image as a receipt, which is now refused. It uses a real one, and also checks who can open it.

### Verified
- **Backend:** 1,510 of 1,511 tests pass, 1 skipped, on the final code. 33 are new.
- **Frontend:** 382 tests pass (89 shared, 12 player, 281 portal); 6 are new. Typecheck is clean, lint has no errors (6 older warnings), and all four apps build.
- **Browser**, on a production build of the player app: ask to join, approve, send a receipt, reject it with a reason, send another, confirm; bring a guest and approve them; the payments list, and a player refused the download; take a waitlist offer; the start checks; and changing the settings. No sideways scroll at 320 and 390 px. This was covered over several runs, because the test setup (several servers sharing one SQLite file) sometimes refused a write.
- **Not checked in the browser:** clicking the spreadsheet download (the test browser can't download files; the file itself was fetched and read), finishing a replacement, reordering the waitlist, an offer or payment limit running out, a full group's waitlist, and the venue portal. The server rules for these have backend tests.

### Migration and rollback
`2026_12_28_190000_add_requests_guests_and_offers_to_open_play` adds empty-by-default columns and lets a participant have no account, for guests. Run, rolled back and run again on a scratch SQLite database with data; no rows were lost. It was **not run on MySQL**; those statements were generated and read. Rolling back drops the new settings, guest names, offers and links to receipt files; the files themselves stay. Seven migrations are now waiting on the local database.

**The server's scheduler must be running.** `open-play:release-spots` runs every minute and ends missed offers and unpaid spots.

### Limits
- **Offline:** requests, offers, guests and payments need a connection. Check-in still works as before.
- **DUPR** shows only the ID the player typed, marked as not checked. There is no verified skill level yet.
- **A player's home page** doesn't list requests waiting for approval; the session page does.
- **Later stages:** standings per group, score cap and match time limit (6), private and invite-only sessions (8).

## Stage 6 report: group standings, group playoffs, court pausing and match limits

Each skill group now has its own standings and can finish with its own playoffs. Hosts can pause or close a court, and games can have a score cap and a time limit. All of it is off until a host turns it on. Ordinary open play still needs no bracket.

### Standings per group
- **Order:** win rate, wins, point difference, points scored, then the matches the tied sides played against each other. A host can choose another order for a group. Sides still level after that are listed by registration order.
- **Fixed partners** rank as a team, everyone else one by one.
- Only finished matches count, and playoff matches don't. A match that isn't from one group counts only in the whole-session list.
- **A player who moves groups** leaves their results in the group where they were played, and starts at zero in the new one.
- The whole-session leaderboard keeps its own rule and order. It now also shows each player's place in their group.
- Players see the group boards on the session page and visitors on the public live page. Limited profiles stay hidden.

### Playoffs per group
- **Settings per group** (Groups tab, "Standings and playoffs"): name, players who qualify, single or double elimination or final only, third-place match, replay of the final, and starting by itself.
- **Doubles with rotating partners** must say how playoff teams are made. CourtFlex doesn't choose for the host. Fixed partners qualify together.
- One group can play its bracket on its own courts while the others keep playing.
- Once a group's standings are locked, its playoff settings stay as they are, and results behind it can't be corrected. Other groups aren't affected.

### Courts
- **Status:** open, paused, unavailable or closed, with an optional reason. A match already on the court plays on and the court stops after it. Waiting matches move to another court. Every change is in the audit log.
- Court cards show the round, the rules, time played against the limit, and the reason a court is stopped. Groups show an estimated wait once three matches have finished.
- **Edit session** is now available while a session is live, so courts can be added or taken out.

### Score cap and time limit
- **Cap:** the first side to it wins, whatever the lead. It can be from the target score to 10 points above it. A cap equal to the target is sudden death.
- **Time limit** (5 to 120 minutes): the scorer sees "Time's up" and who leads, then finishes the match. CourtFlex never ends a match by itself.
- Both can be set for the session or a group. A match keeps the rules it started with.

### Changes to existing behavior
- **A session with groups can't run one bracket for everyone** unless the host allows groups to mix. Each group has its own instead.
- A court can't be taken out of a session while a match is on it.
- Singles, doubles and partner settings can't change during a session once matches exist.
- A player still in a running bracket can't change groups. Nobody can join a group whose standings are locked, and a group past qualifying can't be removed.
- A player moved during a live session gets a notification.
- "Maintenance" now reads "Unavailable".

### Problems found and fixed
- Court cards changed places when a court's status changed. They now keep their order.
- Screens were told a court was free after every match, even when the host had stopped it.

### Verified
- **Backend:** 1,540 of 1,541 tests pass, 1 skipped, on the final code. 30 are new.
- **Frontend:** 399 tests pass (90 shared, 12 player, 297 portal); 17 are new. Typecheck is clean, lint has no errors (6 older warnings), and all four apps build.
- **Browser**, on a production build of the player app with a scratch database: set up two groups, with a refused cap and a refused playoff setup; pause a court during its match and open it again; a match running past its time limit; group standings; lock, make and play the Beginner bracket to a champion with a third-place match while Advanced kept playing; the player and public pages; and changing the cap and time limit of a live session. One small change came after this run: groups in playoffs no longer show an estimated wait. No sideways scroll at 320, 390 and 768 px.
- **Not checked in the browser:** double elimination and fixed-partner playoffs, playoffs starting by themselves, adding a court during a session, finishing a match after time is up, and the venue portal's screens. These have automated tests, except the portal screens, which share the same components.

### Migration and rollback
`2026_12_29_090000_add_group_playoffs_and_court_holds` adds columns that are empty by default. It was run, rolled back and run again on a scratch SQLite database with data; no rows were lost. It was **not run on MySQL**; the statements were generated and read. Rolling back drops the group playoff settings, caps and limits of groups, and court holds. Playoff matches and teams stay, but the teams lose their link to a group. Eight migrations are now waiting on the local database.

### Limits
- **Scores the host types in** aren't checked against the target, cap or lead. This is how it worked before.
- **Offline:** changing a court's status and running playoffs need a connection. A stopped court gets no matches offline either.
- **Later stages:** court rules for tournaments (7), offline schedules and groups in full (9).

## Stage 7 report: tournament divisions, court rules, double elimination and the wizard

A tournament can now have several divisions, each with its own players, format, scoring, fee and champion. Organizers choose which matches each court takes. Double elimination is a real draw. Creating a tournament is an eight-step form that never asks for a court booking first. A tournament without divisions works as before.

### Divisions
- **Each division has:** name, singles or doubles, category (open, men, women, mixed), skill levels, rating range, number of places, format, pools, entry fee and, if wanted, its own scoring rules. Up to 12 per tournament.
- **Eligibility is checked on the server** for the player and the partner. Players see why they can't enter a division.
- **Before the draw** the organizer can edit divisions, cancel one with a reason, and move an entry. Moving someone who isn't eligible needs a second confirmation and is recorded.
- Each division has its own draw, tables, leaderboard and podium. The tournament finishes when every division has.

### Court rules
- A court can take any match, only some, or none. "Some" is chosen by division, category, skill level, stage and round. Nothing is tied to a court number.
- A draw can't start if no court takes one of its matches. The organizer is told which.
- Rules can change during play. Matches that haven't started move if their court no longer takes them. One match can be moved by hand, against the rules only after a second confirmation.

### Formats
- Single elimination, **double elimination**, round robin, pools then knockout, and **pools then double elimination**.
- Double elimination has a winners bracket, a losers bracket and a grand final. The replay of the grand final can be turned off.
- Score cap and time limit now work in tournaments too.
- **Offline:** on the device that runs the tournament, losers also move to their next match. A grand final replay is set up once the device is online.

### Problems found and fixed
- Every later-round match was put on the tournament's first court. They now go to the court with the fewest open matches.
- The public results address failed for finished tournaments in development.
- Receipts showed the tournament's fee. They now show the fee of the entry.

### Verified
- **Backend:** 1,573 of 1,574 tests pass, 1 skipped. 33 are new.
- **Frontend:** 417 tests pass (105 shared, 12 player, 300 portal); 18 are new. Typecheck is clean, lint has no errors (6 older warnings), and all four apps build. After the full run, two labels were corrected; typecheck, the player and portal builds and the browser run were repeated, the full test suites were not.
- **Browser**, on production builds with a scratch database: the wizard at an outside venue with two divisions and a court rule; a player choosing a division; editing divisions, a refused move and saving court rules; the draw; moving a match; playing a round robin and a double elimination, with a grand final replay, to two champions; and the venue portal's wizard and tournament page. No sideways scroll at 390 px.
- **Not checked in the browser:** pools then double elimination, paid divisions, cancelling a division, and offline play. These have automated tests.

### Migration and rollback
`2026_12_29_120000_add_divisions_and_court_rules_to_tournaments` only adds columns. It was run, rolled back and run again on a scratch SQLite database with data; no rows were lost. It was **not run on MySQL**; the statements were generated and read. Rolling back drops division settings, division champions and court rules. Nine migrations are now waiting on the local database.

### Limits and changes to know about
- A player can have **one entry per tournament**, so not two divisions.
- An entry can't move to a division with a different fee.
- **Older tournaments saved as "double elimination"** were drawn as single elimination. If one hasn't started yet, it will now get a real double elimination draw.
- The separate bracket generator refuses tournaments with divisions.
- Approval, waitlist, guests and a cover photo exist for open play only.

## Stage 8 report: finding events, private events, discussion and final reports

Anyone can search and filter sessions and tournaments without an account. Hosts choose who can find an event. Each event has its own discussion, and finished events have a final report. This fixes D7 and D8.

### Finding events
- **Filters, all answered by the server:** search (event, host, venue, city), days, skill level, price, distance, open spots, format, and singles or doubles. Results come in pages.
- **Cards show** the host, venue, time, fee, spots, skill groups, format, distance and a few player photos. Players with a limited profile are left out of the photos.
- **Location** is rounded to about a kilometre before it is sent, and is never saved.
- Offline, the saved list shows and the filters are off.

### Who can find and join
- **Everyone**, **only with the link**, or **only people you invite**. It is set in the session and tournament forms and under "Share and live page".
- The server enforces it for lists, event pages, registration, brackets, reports, discussion and offline sync. Someone without access gets "not found".
- All existing sessions stay listed, including those whose live board was private.

### Discussion and notices
- People in the event write and read messages. Others who can open the event see announcements only. Hosts can hide a message or stop someone writing.
- Unread messages are counted. An announcement notifies everyone in the event; an ordinary message notifies nobody.
- New notices: invitation, event changed, event cancelled, check-in open, called to a court, up next, match result, playoff place, event finished. Each is sent once and carries the event, match and court ids.

### Ending a session and the report
- **A session can't end** while a match has no result, a score is disputed, or another device still has unsent changes. Unplayed playoff matches can be skipped only when the host says so, and that is recorded.
- **The report has** winners, standings, player statistics, every match, court use and length. Money appears only to people allowed to handle it, and is never stored in the report.
- An authorized correction rebuilds the report and marks it as corrected.

### Problems found and fixed
- Players were never told when a session or tournament was cancelled, or when they were called to a court.
- Offline sync sent every session in its time window to any signed-in player.
- Visitors received the host's payment account numbers. They now get the names of the methods only.
- An older join address skipped the fee, approval and membership rules.
- The tournament bracket address had no access check.
- Visitors saw an error in place of the playoffs on a session page. The panel is now for signed-in people; visitors have the live page.
- Players lost the leaderboard and bracket when their session ended. They keep them now; people who didn't play use the report.

### Tests changed
- "Ending a session also closes unfinished playoff matches" now confirms skipping the playoffs, which is the new rule.
- The share dialog test uses the new label "Only people you invite" and has the invite list stubbed.

### Verified
- **Backend:** 1,644 of 1,645 tests pass, 1 skipped. 71 are new.
- **Frontend:** 429 tests pass (107 shared, 12 player, 310 portal); 12 are new. Typecheck is clean, lint has no errors (5 warnings), and all four apps build.
- **Browser**, on production builds with a scratch database: filters and pages as a visitor; a private session and an invite; link-only access with and without the link; messages, an announcement and hiding a message; ending a session that was blocked, then ready; ending without the playoffs; the report as host and visitor; tournament discussion for a player and on the venue portal. No sideways scroll at 390 px on the six screens measured.
- **Not checked in the browser:** a tournament's final report, a corrected report, the payment summary, the notices' links, and the venue portal's session console. The first three have automated tests.

### Migration and rollback
`2026_12_30_120000_add_event_access_and_invites` and `2026_12_30_130000_create_event_discussions_and_reports` only add columns, tables and indexes. They were run, rolled back and run again on a scratch SQLite database with data; the four tables counted kept all their rows. They were **not run on MySQL**; the statements were generated and read. **Rolling back makes link-only and private sessions public again** and drops invites, messages and reports. Eleven migrations are now waiting on the local database.

### Limits and changes to know about
- Signed-in people who aren't in a listed session can still get full player names from its live leaderboard and bracket addresses while it runs, even for limited profiles. This is older behavior and belongs in the Stage 9 security review, along with the player search, which matches email addresses.
- Tournaments still finish by themselves when every match has a result; the checklist is for sessions.
- Distance needs a venue with a location. Venues without one don't appear in distance results.

## Stage 9 report: offline schedules, DUPR status, security, speed and your 32-player event

This is the last stage. Two documents go with it: [how it works](OPEN_PLAY_REFERENCE.md) (architecture, tables, matchmaking, permissions, referees, rankings, offline) and [deployment and rollback](OPEN_PLAY_DEPLOYMENT.md).

### Your 32-player event
`SkillBasedEventAcceptanceTest` runs "Friday Night Skill-Based Pickleball Open Play" through the API as the host, 32 players and 4 referees. **All 22 expected results are met.**
- It covers an outside venue with no booking, payments to the host, four skill groups on four courts, 28 matches, a referee scoring without internet, a repeated send, a conflicting result, and the final report.
- Playoffs stay off in this test. Group playoffs are tested in `GroupPlayoffsTest`.
- The internet loss is simulated by sending the saved points late. The browser check below used a real offline browser.
- None of the example's names or numbers are in production code.

**It found a real fault.** With 8 players on one court, the same two foursomes took turns all night, so partners repeated. The scheduler put equal rest ahead of new partners. Now partners, opponents and rest are weighed together, and even games still come first:

| Players and courts | Repeated partners before | Now | Most rounds sitting out, before and now |
|---|---|---|---|
| 8 on 1, 7 rounds | 2 | 0 | 1, then 2 |
| 8 on 1, 14 rounds | 16 | 0 | 1, then 2 |
| 12 on 1, 12 rounds | 6 | 0 | 2, then 3 |

This changes new and rebuilt schedules only. It replaces the order given in the Stage 3 report.

### Offline
- **Matches made offline follow the saved schedule**, and fill the same places on the server's schedule once online.
- The Schedule tab shows what was played offline. Fixed partners stay together.
- Three problems found and fixed while checking this:
  - A match started offline on a live-scored court had no way to record its result.
  - A sign-in that ran out just before sending marked the unsent work as failed. It now waits for the next sign-in.
  - The offline notice said both that the schedule was followed and that round robin had stopped.

### DUPR
**Not connected, and the session form says so.** DUPR access, a key and documentation are still needed. Nothing is sent, and nothing can be marked as sent without DUPR's own match number. The host's choice per session is ready for the day it is turned on.

### Rankings
No rule changed. The two-match minimum, casual exclusion, areas and corrections keep their existing tests.

### Security review

| Found | Now |
|---|---|
| Any signed-in person could read full names from a session's leaderboard, standings, bracket, matches and queue, even for limited profiles | Only people in the session. Others use the live page, which hides limited profiles. |
| Public match lists and tournament brackets showed limited profiles in full, and the reason for a dispute | Hidden |
| A host could name another event's match when rotating players or disputing a result | Refused |
| Two older join addresses ignored closed registration and could overfill an event | They follow the normal rules |
| Player search confirmed parts of an email address | Players need the whole address. Hosts and staff can still search by part of it. |
| Live event messages were set up on public channels | Private. None are sent today, because live screens ask the server instead. |

**A new test calls every session and tournament address** as a visitor, an outsider, another organizer, a player, and a host borrowing another event's records.

Read and found sound: request limits on public addresses, database queries, bulk writes, uploaded receipts, cleaning of formatted text, and secrets in the frontend. This was a review of the code, not an outside penetration test.

### Speed
Measured on this computer with an in-memory SQLite database, best of three. **Production on MySQL will have different times; the query counts carry over.**

| Page | Before | After |
|---|---|---|
| Live dashboard, 32 players | 311 queries, 294 ms | 56 queries, 123 ms |
| Live dashboard, 100 players | 823 queries, 623 ms | 64 queries, 287 ms |
| Session page, 100 players | 232 queries, 250 ms | 33 queries, 103 ms |
| Leaderboard, 100 players | 208 queries, 147 ms | 9 queries, 36 ms |
| Queue, 100 players | 308 queries, 233 ms | 10 queries, 67 ms |
| Tournament page, 128 entries | 729 ms | 158 ms |
| World ranking, 5,000 players | 704 ms | 412 ms |

- The dashboard refreshes every few seconds on every open screen, so it mattered most. A new test fails if these pages start asking more per player.
- **Not changed:** saving a 100-player schedule (about 1 s), recording a result (about 0.35 s) and making a 128-entry draw (about 0.5 s). These write many records together on purpose.
- **Worth doing later:** the world ranking sends every ranked player at once (223 KB for 1,000). The venue portal loads as one 1.7 MB file (475 KB compressed).

### Tests changed
- `DuprServiceTest`: one test now needs a ranked session, a key and an address.
- `BroadcastingTest`: expects private channels.
- `LeaderboardTest`: the viewer is now the host, because outsiders no longer see it.

### Verified
- **Backend:** the full run passed 1,668 of 1,669 tests, with 1 skipped. One more was added afterwards and passes with its file, making 25 new tests. No backend code changed after the full run.
- **Frontend:** all 438 tests pass (114 shared, 12 player app, 312 venue portal). Types are clean, lint has 0 errors and 5 older warnings, and all four apps build.
- **Browser**, on a production build with a scratch database: planning and saving a schedule; going offline, reloading, playing two matches in order; coming back online with every match in its place; the rankings and DUPR text on the form; and the session page for someone not in it, at 390 px with no sideways scroll.
- **Migrations:** none in this stage. All 11 waiting ones were rolled back and applied again on a scratch SQLite database with data. The 13 tables counted kept every row.

### Not verified, and what is blocked
- **MySQL.** No migration from this revamp has run on MySQL, only on SQLite. Run them on a staging copy before production.
- **Many people at the same moment.** Registration and results are locked in the code, but SQLite can't test true simultaneous use, and there was no load test.
- **Real phones.** Sizes were checked in desktop Chrome only.
- **DUPR** waits for DUPR. **Instant updates** need a websocket server and your approval; screens refresh every 3 to 15 seconds.
- Tournaments have no DUPR option, co-hosts or closing checklist.
- **Nothing is committed or deployed**, and your local database still waits for 11 migrations.

### Files
Changes from this brief are mixed with earlier uncommitted work: about 370 changed or new paths in the frontend and about 430 in the backend. Main places: `app/Services/OpenPlay`, `app/Services/Tournaments`, `app/Services/Events`, `app/Support`, `packages/api/src`, `packages/features/src`, and the event pages of the player app and venue portal.

### Where each deliverable is

| Deliverable | Where |
|---|---|
| Audits, Reclub gap analysis, current and proposed workflows | Sections 2 to 6 above, and Reference 3 |
| Architecture, tables | Reference 1 and 2 |
| Migrations, deployment, rollback | Deployment guide |
| API | Reference 11, and the generated pages it names |
| Matchmaking, courts, skill groups | Reference 4 and 5 |
| Permissions, referees, rankings, DUPR, offline | Reference 6 to 10 |
| Tests, security, speed, limits, files | This report |
