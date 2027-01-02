# Database

Measured on SQLite with a small test database. Query counts carry over to MySQL; index choices don't. **No new index is proposed yet**, because that needs `EXPLAIN` on MySQL with realistic data.

## Repeated queries

GET routes: 210 measured. Typical page: 7 queries. Slowest 5%: 26 or more.

| Route | Queries | Cause | Fix |
|---|---|---|---|
| `/venues/{slug}/booking-day` (A-05, fixed: now 17) | 199 | Hours, blocks, sessions, tournaments and bookings are read again for each half hour and court | Read each once per day, then compare in memory |
| `/open-play/{id}/dashboard` (A-17, partly fixed: 170 when it fills courts, 45 otherwise, was 51) | 176 | Opening it fills free courts, writing and logging each player | Court list now read once. The rest is the work of making matches and telling players, left as it is |
| `/tournaments/{id}/umpires/candidates` (fixed: now 7) | 111 | Checks roles for 60 people one at a time (99 queries) | Use the roles already loaded |
| `/open-play/{id}/eligible-scorers` (fixed: now 6) | 109 | The same check | Same |
| `/organizers/{type}/{id}/sessions` (fixed: now 29) | 53 | Host, payment methods and roles per session | Load together |
| `/open-play` (fixed: now 26) | 35 | Same | Same |

The booking fix gives the same free times as before. A test compares old and new answers for every half hour across closed days, hours past midnight, closures, bookings, sessions and tournaments. Saving a booking still checks the database directly.

## Your suggested indexes

The schema already has 315 index and unique definitions, added over three performance passes. Most suggestions exist or don't match the real column names. Worth testing on MySQL first: time-range lookups on `open_play_sessions` and `tournaments`, which read the whole table on SQLite.

## Integrity

Bookings, payments, approvals and session creation use transactions with row locks, and payments use one-time keys. Double booking and duplicate payment are covered by existing tests. Production data was not inspected.
