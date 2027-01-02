# Speed results

Same laptop, script and test data as the [baseline](12-performance-baseline.md). Batch 2, December 29, 2026.

## Requests when a page opens

| Page | Before | After |
|---|---|---|
| Player home | 38 | 14 |
| Player matches | 21 | 9 |
| Owner, Today | 35 | 13 |
| Owner, Staff | 26 | 10 |

## Layout shift (target 0.10 or less)

| Page | Before | After |
|---|---|---|
| Venue, 390 px | 0.32 | 0.00 |
| Feed, 390 px | 0.20 | 0.00 |
| Owner, Today | 0.04 to 0.17 | 0.03 to 0.05 at 360, 768 and 1280 px |

## Booking page

Database queries for two courts: **199 before, 17 after**. More courts or longer hours no longer add queries for each time slot. The two court availability routes use the same method.

## Loading time

Main content appeared in 0.6 to 1.3 seconds on every page except the landing page's first visit (2.5 s). These times vary by several tenths of a second between runs on this computer, so no gain is claimed. Download sizes are unchanged; that is batch 4.

## Batch 4: portal downloads

Script needed before the first page shows, compressed:

| App | Before | After |
|---|---|---|
| Owner and staff | 463 kB | 297 kB |
| Admin | 314 kB | 241 kB |

Time until the page heading shows, on a simulated phone (processor slowed 4 times, 1.6 Mbit/s, 150 ms delay, nothing cached). "Before" is the same code built as one file. Two loads each:

| Page | Before | After |
|---|---|---|
| Owner, Today | 7.2 s, 6.2 s | 5.8 s, 5.3 s |
| Owner, Payments | 7.2 s, 5.9 s | 5.1 s, 5.1 s |
| Owner, Open play | 6.4 s, 5.3 s | 4.6 s, 4.8 s |
| Admin dashboard | 5.6 s, 4.0 s | 4.0 s, 3.7 s |
| Admin, Users | 6.5 s, 5.5 s | 5.4 s, 4.6 s |

This is still above the 2.5 s goal on such a phone. What remains is mostly React, the router, the form checker and offline storage, which every page needs.
