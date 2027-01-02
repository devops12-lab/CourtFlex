# Roles and access

## How it was tested

625 API routes were called as ten accounts, against real records belonging to someone else. Every call was rolled back. Numbers are routes. Guest, scorer, owner, admin and sysadmin were tested again after batch 1; the others are from before it.

| Account | Worked | Refused (401/403) | Not found (404) | Needs valid input or state (409/410/422) | Server errors |
|---|---|---|---|---|---|
| Guest | 34 | 527 | 8 | 56 | 0 |
| Suspended | 34 | 509 | 26 | 56 | 0 |
| Other player | 83 | 399 | 42 | 101 | 0 |
| Other owner | 66 | 424 | 44 | 91 | 0 |
| Other organizer | 69 | 416 | 47 | 93 | 0 |
| Scorer | 88 | 401 | 41 | 95 | 0 |
| Host | 114 | 307 | 51 | 153 | 0 |
| Owner | 119 | 332 | 50 | 124 | 0 |
| Admin | 139 | 319 | 45 | 122 | 0 |
| Sysadmin | 103 | 388 | 35 | 99 | 0 |

- **Suspended** accounts reach nothing beyond what a guest can see.
- **Other player, other owner and other organizer** got no private data from a venue, booking, payment or session that wasn't theirs. What worked for them was their own account, public lists and shared pages.
- **Admin** was refused by every sysadmin route.
- **Sysadmin** reached eight admin routes, all of them shared by design.
- A request that needs input (422) proves only that the route didn't crash. The 21 that answered a stranger this way were followed up in code: match results, disputes, scores, undo, guests and payment proofs check permission after the input. None skips it.

The answer for each route is in [02](02-route-inventory.md).

## What each role may do

| Action | Player | Organizer | Scorer | Front desk | Manager | Owner | Admin |
|---|---|---|---|---|---|---|---|
| Book a court for themselves | Yes | Yes | - | - | - | - | - |
| Manage venue bookings | - | - | No | Yes | Yes | Yes | - |
| Verify payments | - | Own events | No | Yes | Yes | Yes | Subscriptions |
| Host open play | With approval | With approval | Owner approves | Owner approves | Owner approves | At once | - |
| Approve player and organizer sessions | - | - | No | No | Yes | Yes | - |
| Venue settings, staff, plan | - | - | No | No | Some | Yes | Oversight |
