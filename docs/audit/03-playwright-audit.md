# Browser audit

Production builds of all four apps against the real backend, on a temporary database. Chrome, one worker per role.

| Check | Result |
|---|---|
| Pages opened | 129, as guest, player, organizer, owner, manager and admin |
| Failed to open | 0 |
| JavaScript errors | 0 |
| Broken images | 0 |
| Server errors (5xx) | 0 |
| Sideways scroll, 12 widths | 26 pages (A-09, A-18) |
| Accessibility, no failures | 31 pages |

Seven pages showed no main heading when measured (for example the owner's booking page and the admin error log). They may still have been loading, so this needs a second look before it counts as a finding.

Failed requests seen, all explained: final reports for unfinished events (409), regions and rankings with no location data in the test database (422, 404), a session that wasn't in the test data (404), and a members-only list asked for by a guest (401). The owner's session editor asks for organizer bookings and is refused (403): harmless, but a wasted request.

## Workflow tested end to end

The Open Play hosting flow passed all 15 steps at 360 and 1280 px: a player finds a court nearby, sends a request, a manager declines with a reason, the player changes it, the manager approves, another player joins, and the host checks them in and records cash. It also covers front desk to owner approval, instant owner publishing, taken courts leaving the search, and the organizer path.

## Not tested

| Area | Why |
|---|---|
| Firefox and WebKit (Safari) | Not installed. Needs approval to download |
| Real phones and tablets | None connected |
| Production or staging | No access given |
| Every button, form and upload on every page | This pass covers loading, layout and access. The 24 existing browser specs cover many forms but were not re-run, because they would reuse the development servers you have open |
| Landscape, zoom, touch gestures, screen readers | Need a manual pass |
| Session expiry, back and forward | Not covered in this pass |
| Full tournament and match scoring across roles | Covered by backend tests; not repeated in the browser |
| Sysadmin panel pages | Checked through the API only |
| API: backups, restores, logs, server settings, webhooks, downloads | Left out on purpose. 48 of 673 routes |
| API: about 50 routes with no matching test data | Answered "not found" for the owner, such as invoices, staff edits and drafts |

## Making it permanent

Add this pass as a Playwright project that starts its own servers on a temporary database, so it never touches development data. `@playwright/test` is already installed; `axe-core` is present only through another package and would need adding properly.
