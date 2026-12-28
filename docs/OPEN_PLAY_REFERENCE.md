# Open Play and Tournament reference

How the finished system works. The history, audits and decisions are in [OPEN_PLAY_REVAMP_PLAN.md](OPEN_PLAY_REVAMP_PLAN.md); releasing it is in [OPEN_PLAY_DEPLOYMENT.md](OPEN_PLAY_DEPLOYMENT.md).

## 1. Architecture

```mermaid
flowchart LR
  subgraph Apps
    P[Player and organizer app] --- V[Venue portal] --- A[Admin]
  end
  D[(Saved copy and unsent changes on the device)]
  Apps <--> D
  Apps -->|HTTPS, asks again every few seconds on live screens| API[Laravel API]
  D -->|unsent changes, in order| Sync[Sync service]
  Sync --> API
  API --> S[Event services]
  S --> DB[(MySQL)]
  S --> Q[Queue: mail and notices]
```

- **The server decides** registrations, spots, payments, court reservations, official results, brackets and rankings. Devices keep a copy and send changes.
- **Synced changes go through the same code** as online ones, with the same permission checks.
- **Backend code:** `app/Services/OpenPlay`, `app/Services/Tournaments`, `app/Services/Events`, `app/Support/OpenPlay`, `app/Policies`.
- **Frontend code:** `packages/api` (data, offline rules), `packages/features` (shared screens), then the apps.

## 2. New tables

```mermaid
erDiagram
  open_play_sessions ||--o{ open_play_groups : "splits into"
  open_play_sessions ||--o{ open_play_participants : has
  open_play_sessions ||--o{ open_play_matches : has
  open_play_sessions ||--o{ open_play_schedules : plans
  open_play_sessions ||--o{ open_play_cohosts : "helped by"
  open_play_groups |o--o{ open_play_participants : places
  open_play_groups |o--o{ open_play_matches : owns
  open_play_groups |o--o{ open_play_schedules : "follows"
  open_play_schedules ||--o{ open_play_schedule_matches : lists
  open_play_schedule_matches |o--o| open_play_matches : "becomes"
  open_play_matches ||--o{ match_result_submissions : "disputed by"
  tournaments ||--o{ tournament_categories : "divided into"
  courts ||--o{ umpire_assignments : "refereed by"
  users ||--o{ umpire_assignments : referees
```

These tables serve both kinds of event. Each row names the event by `event_type` and `event_id`:

| Table | Holds |
|---|---|
| `event_venues` | An outside venue: name, address, map point, directions |
| `event_invites` | Who may open a private event |
| `event_messages`, `event_discussion_members` | Discussion, unread counts, muted people |
| `event_reports` | The final report, kept when the event ends |
| `umpire_assignments` | One referee per court for the whole event |
| `offline_event_holds` | The device allowed to run the event offline |

Courts of an outside venue are rows in `courts` with no venue. They never appear for booking.

## 3. Creating and running a session

1. **Create** at a CourtFlex venue or an outside place. No booking is needed or made. At a CourtFlex venue the owner approves the courts, unless a valid booking is linked.
2. **Register**, straight in or with the host's approval. A full session has a waitlist with timed offers.
3. **Pay the host directly.** The player sends a receipt and the host confirms or rejects it. CourtFlex never holds the money.
4. **Check in.** Starting a session doesn't check anyone in.
5. **Play.** Each open court gets the next match from the schedule, or from the queue when there is no schedule.
6. **Record** the result. The next match on that court is called.
7. **Playoffs**, only if turned on.
8. **End.** Refused while a match has no result, a score is disputed or another device holds unsent work. The report is then saved.

## 4. Which players get the next match

**Hard rules, never broken:** a player is in one match at a time; a court holds one match; only checked-in players who aren't resting; a group uses its own players and courts; nobody passes the game limit.

**With a schedule** (`RoundRobinScheduler`), these decide the order:
1. Even number of games. This always comes first.
2. Different partners, different opponents and rest, weighed together. A repeated partner costs most (60, growing with each repeat), then a repeated opponent (10), then each round of rest given up (8).

The seed is stored, so the same input always gives the same schedule. A match may come forward from the next two rounds to fill an empty court.

**Without a schedule**, the queue ranks players by games played, waiting time and variety.

**Fixed partners and singles:** every side meets every other once before anyone meets twice.

## 5. Courts and skill groups

- A court belongs to one group at most. A court in no group is only for matches added by hand.
- **Placing players** uses the level the host set for this event, else the profile level, and the rating range if the group has one. A rating counts only after a rated match.
- Placing is automatic, suggested, or by hand. Someone who fits no group waits for the host.
- **Groups are never mixed automatically.** Mixed matches need the host's setting and are added by hand.
- Court numbers and levels are the host's choice. Nothing in the code links them.
- A paused or closed court finishes its current match, then stops.

## 6. Referees

- The host puts a referee on a court once. Every match on that court gets that referee until the event ends or the host changes it.
- The referee is told when a match is up next, ready, moved or cancelled.
- A referee can score only the matches they are assigned to.
- **The host records the final result** from what the referee sent. A different score is kept and must be settled before the event can end.

## 7. Who may do what in a session

**Who counts as the host** depends on who organizes the session:

| Organized by | Host rights go to |
|---|---|
| A person | That person only |
| A club | The person who made it, and the club's owner, admins, managers and organizers |
| A venue | The person who made it, and the venue's owner and staff |

| Action | Visitor | Signed in | Player in it | Referee | Co-host | Host |
|---|---|---|---|---|---|---|
| Open a public session and its live page | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Full names, queue and leaderboard | | | ✓ | ✓ | ✓ | ✓ |
| Score live | | | | own matches | ✓ | ✓ |
| Dispute a result | | | own matches | own matches | settles it | settles it |
| Run courts, queue, groups and schedule | | | | | ✓ | ✓ |
| Edit, cancel, choose co-hosts | | | | | | ✓ |
| Confirm a payment | | | | | | ✓ |

- **Money at a venue's own session** is stricter: the owner, managers and front desk confirm payments. Only the owner and managers give money back.
- **Requests for a venue's courts** are answered by that venue's owner or managers, whoever organizes the event.
- **Private and link-only events** answer "not found" to anyone without access.
- Tournaments have the same split between organizer, referee, player and visitor, without co-hosts.
- All of this is checked on the server. `EventAccessSweepTest` calls every session and tournament address as a visitor, an outsider, another organizer, a player and a host borrowing another event's records.

## 8. Rankings

- Ratings are ELO, separate for singles and doubles, starting at 1200.
- A result counts only from a ranked session or tournament, once, when it is official. Casual games never count.
- A player is listed after 2 rated matches. **The first rated match counts toward the minimum but doesn't move the rating; the second does.** This is the existing rule and wasn't changed.
- Boards exist per barangay, city, province, country and worldwide.
- A correction adds an entry to the history; it never edits an old one.
- Session standings are separate and never change a rating by themselves.

## 9. DUPR

**Not connected.** CourtFlex has no official API access, key or documentation from DUPR. The session form says so, and nothing is sent.

What is ready for the day access exists: a setting per session; casual matches excluded; every player needs a DUPR ID; an unclear answer is never sent twice; nothing is marked as sent without DUPR's own match number. What is missing: partner access, checking the request format against DUPR's documentation, a scheduled status check, and tournaments.

## 10. Offline

- **Prepare** an event while online: players, courts, groups, referees, schedule, standings and bracket are saved on that device.
- **One device holds the event.** Other devices can't change it until the hold is released or runs out (24 hours).
- **Works offline on the holding device:** check-in, rest, making and starting matches, scoring, results. Matches follow the saved schedule. Results show as waiting to sync, never as official.
- **Needs a connection:** registering, confirming payments, changing groups or schedules, starting playoffs, rankings, first sign-in, anything never opened before.
- **Each change carries** its own id, a retry key, the person, device, event, time, the server version it was based on, its status and retry count. It stays on the device until the server has accepted it.
- **The same change sent twice counts once.** A result that disagrees with the saved one goes to review and changes nothing.
- **Another person signing in** clears the saved copy. The first person's unsent changes are set aside for them.

## 11. API

The full list is generated from the code at `/docs-api-endpoints` on the backend, the tables at `/docs-data-model`, and workflows at `/docs-work-flow`. Groups of addresses under `/api/v1`:

| Area | Address |
|---|---|
| Sessions | `/open-play`, `/open-play/{session}` |
| Groups, schedule | `/open-play/{session}/groups`, `/schedule`, `/schedule/preview` |
| Players | `/open-play/{session}/participants/{participant}/…` |
| Matches | `/open-play/{session}/matches/{match}/…` |
| Live scoring | `/matches/{match}/score-events` |
| Tournaments, divisions | `/tournaments/{tournament}/…` |
| Discussion and report | `/events/{type}/{id}/…` |
| Offline | `/sync/…` |
