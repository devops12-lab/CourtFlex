# CourtFlex Portal Revamp

Premium, mobile-first refresh of the player app, venue owner portal and Super Admin portal.
The night-session palette is unchanged: deep navy surfaces, court-line white, ball gold and field green.

## Vision

- **Premium, not decorative.** Calm layered surfaces, confident type and restrained gold/green accents.
- **Mobile first.** Thumb-reachable navigation, safe-area aware sheets and comfortable 44px controls.
- **One system.** The three portals share navigation rhythm, page headers, cards, controls and states.
- **Production ready.** No placeholder screens, preserved permissions and flows, accessible focus and reduced motion.

## Progress

### Foundation

- [x] Audit all three apps, routes, shared packages and current theme
- [x] Refresh design tokens while preserving brand colors
- [x] Add ambient app background, glass surfaces, elevation and typography utilities
- [x] Upgrade shared Button, Field, Tabs, Segmented, Sheet, DataTable and status badges
- [x] Add shared PageHeader, SectionHeader and StatCard primitives
- [x] Upgrade shared SessionCard, ClubCard and AnnouncementBanner

### Public landing page

- [x] Mobile-first hero with full-width actions, court booking illustration and trust points
- [x] Responsive glass site header and mobile navigation menu
- [x] City discovery strip with direct search links
- [x] Three-step booking section with shared card surfaces
- [x] Open play and clubs section with queue preview
- [x] Pay-at-venue section with booking receipt illustration
- [x] Court-owner pitch with operations preview and trial CTA
- [x] Final call to action and responsive multi-column footer
- [x] Landing page checked at 320px, 360px, 390px, 834px and 1440px

### Player app

- [x] Desktop sidebar: brand, grouped navigation, active treatment, account card
- [x] Mobile and tablet: glass header, floating bottom dock, safe-area spacing
- [x] Home: next-game stage, momentum scoreboard, command rail and swipeable discovery sections
- [x] Courts: premium search band, featured venue card, mobile-first results toolbar and filter bottom sheet
- [x] Courts: quick filters stay visible on phones; court type, price, surface and amenities live in the filter sheet
- [x] Booking flow: compact venue hero, four-step progress rail, phone court picker and time grid, desktop availability table
- [x] Booking flow: sticky selection bar stays fixed and reachable at every scroll position
- [x] Bookings: page header, booking cards, ticket, empty states
- [x] Open play: header, search/filter surface, session cards and session detail
- [x] Matches, rankings, player stats and tournaments: shared page chrome and cards
- [x] Clubs and Me: profile/settings-style layout and cards
- [x] Venue, court, session, booking, tournament and auth flows: shared controls and surfaces
- [x] Profile, host-session, start-club and manage-club forms
- [x] Not-found states

### Venue owner portal

- [x] Desktop sidebar: venue identity, grouped navigation, account area
- [x] Mobile and tablet: header, venue switcher and floating dock
- [x] Today: day hero, key numbers, readable court board and collections panel
- [x] Bookings: calendar toolbar, board surface and sheets
- [x] Open play, matches and tournaments: shared page chrome and cards
- [x] Courts and staff: list/detail surfaces and forms
- [x] Payments: ledger cards and tables
- [x] Settings and plan: form sections, plan card and save actions
- [x] Venue picker, session detail, not-found and loading states

### Super Admin portal

- [x] Desktop sidebar: admin identity, grouped navigation, account area
- [x] Mobile and tablet: header and floating dock with More sheet
- [x] Dashboard: command-center hero, review queue, revenue and metrics
- [x] Venues and clubs: filters, data tables and detail pages
- [x] Users: filters, table and profile page
- [x] Billing and revenue: financial surfaces and tables
- [x] Competition, announcements and audit log
- [x] Platform settings, guards and not-found states

### Verification

- [x] Player typecheck and production build
- [x] Owner portal typecheck and production build
- [x] Super Admin typecheck and production build
- [x] Browser pass at 1440px desktop, 1024px laptop, 834px tablet, 390px phone and 320px small phone
- [x] Courts and booking flow checked through schedule → details → payment at phone, tablet and desktop widths
- [ ] Final keyboard focus, reduced motion and contrast pass

Verified with:

```bash
pnpm --filter @courtflex/player typecheck && pnpm --filter @courtflex/player build
pnpm --filter @courtflex/portal typecheck && pnpm --filter @courtflex/portal build:site
pnpm --filter @courtflex/admin typecheck && pnpm --filter @courtflex/admin build:site
```

All six commands pass. Vite reports only the existing large-chunk advisory for the map and main bundles.

The browser pass covered the core screens of all three portals, the phone More sheet, and loaded states
from the local API. No page-level horizontal overflow remains. Wide calendars and filter rows scroll inside
their own containers by design.

### Visual QA fixes

- Moved the public site's full navigation to the wide breakpoint, so 1024px screens keep a clean header with the menu button.
- Replaced the booking table on phones with a court picker and tap-sized time-slot grid; the full table remains on tablets and desktop.
- Fixed the four-step rail wrapping and kept the connector line clear of the step labels.
- Let the booking page skip the transformed page-entrance wrapper so its fixed action bar stays in the viewport and in the tab order.
- Compacted the mobile venue hero so the schedule and first available times appear sooner.
- Moved the fixed sidebar breakpoint from tablet to desktop so 834px tablets get the full content width.
- Kept the floating dock and compact header active on tablet widths.
- Fixed the player profile club card widening the page by 11px on phones.
- Shortened Today court labels and widened their pinned column so names no longer wrap character by character.
- Made the landing header CTA compact on 320px screens and removed the hero illustration's minimum width.

### Premium booking and discovery pass (2026-11-10)

- [x] Added a shared `PageBack` control (round 44px target, consistent hover/focus treatment) and applied it to every detail flow
- [x] `/bookings`: rebuilt the list as premium court passes with date blocks, booking-code chips, payment/status rails, price and a clear pass action
- [x] `/sessions`: added a live-session pulse, clearer search and level filters, result count and consistent header/spacing
- [x] `/venues/:slug` and `/courts/:id`: added venue booking CTA, stronger venue stats, premium court hero, dates, live time slots and a sticky review-booking bar
- [x] `/matches`, `/matches/new`, `/players/me`, `/players/4` and `/rankings`: added match overview counts, richer match cards, consistent match setup cards, player back navigation, premium rating cards and a top-three podium
- [x] `/tournaments` and `/tournaments/:slug`: added a tournament pulse, entry-fill progress, premium tournament cards, hero facts, consistent back navigation and card surfaces
- [x] `/clubs`, `/clubs/community/:slug` and `/clubs/new`: added directory count, clearer filters, club/venue hero stats, venue booking action and shared back navigation
- [x] `/me` and `/me/profile`: added profile quick stats, court-line detail surface and shared back navigation
- [x] Standardized page widths, header rhythm, section gaps, card radii and 44px controls across the affected routes
- [x] Preserved API calls, routes, query parameters, booking/payment/scoring behavior and existing accessible labels

#### Verification

- [x] `pnpm --filter @courtflex/player typecheck`
- [x] Focused ESLint on every touched player file
- [x] Prettier write/check on every touched player file and this document
- [x] `git diff --check`

### Consistent page frame (2026-11-10)

- [x] Standardized every player app page and loading skeleton to the same `mx-auto w-full max-w-6xl` frame used by `/me`, `/clubs`, `/sessions`, `/home` and `/courts`
- [x] Kept long forms readable with a left-aligned `max-w-3xl` or `max-w-4xl` column inside the shared frame, rather than centering the page at a narrower width
- [x] Replaced the remaining bespoke back links on booking, session, club, membership, join and owner-signup flows with the shared `PageBack` control
- [x] Verified with focused ESLint, Prettier, `pnpm --filter @courtflex/player typecheck` and `git diff --check`

### Modern leaderboard podium (2026-11-10)

- [x] Rebuilt the `/rankings` top three as a podium with first place centered and elevated, second on the left and third on the right
- [x] Always render the podium, including when a board has only one or two ranked players; missing places show an "Open spot"
- [x] Placed a gold crown on the leader's profile and kept the leader visually larger than second and third
- [x] Moved rank 4 onward into a "Full standings" section so the podium is the focal point without duplicating the top three
- [x] Preserved ranking data, filters, query parameters, the provisional list and player links
- [x] Verified with focused ESLint, Prettier, `pnpm --filter @courtflex/player typecheck` and `git diff --check`

### Player avatars and profile photos (2026-11-10)

- [x] Added a nullable `player_profiles.avatar_style` field and accepted `male`, `female` or null in the compatible profile API
- [x] Added a reusable `PlayerAvatar` with the uploaded photo and illustrated male/female avatars; accounts without a saved choice render the male default
- [x] Added photo upload and removal through the existing `/players/profile/avatar` endpoint, refreshing profile, rankings and stats queries afterward
- [x] Added photo picking and a male/female selector to `/me/profile`; the chosen style stays saved when a photo is removed
- [x] Showed avatars on the rankings podium, the profile header and player stats
- [x] Extended the API schemas, mock profile data and leaderboard/stats payloads with `avatar_url` and `avatar_style`
- [x] Added backend coverage for choosing/clearing `avatar_style` and removing an uploaded avatar
- [x] Verified with Prettier, focused ESLint, `pnpm --filter @courtflex/player typecheck` and `git diff --check`
- [x] Verified with PHP 8.5 lint, the targeted migration, route registration and backend feature tests

### Live demo dataset (2026-11-10)

- [x] Added an idempotent `DemoShowcaseSeeder` and registered it after the existing demo and geo seeders
- [x] Added the Lapu-Lapu Pickleball Club venue: 4 bookable courts, operating hours, evening rates, guest booking settings and payment instructions
- [x] Added 10 ranked demo players with profile locations, male/female avatar styles, ratings and stats; `player@courtflex.test` lands at #2 with 6 doubles games
- [x] Added 18 completed doubles matches plus one scheduled match and one match awaiting the demo player's confirmation
- [x] Added 8 bookings across future, completed, pending-receipt and cancelled states, with 3 verified payments and a receipt for staff review
- [x] Added the Cebu Dink Society community club with 3 plans, 7 members, dues payments and join events
- [x] Added 3 open-play sessions with registrations and a 16-team Lapu-Lapu Open tournament with two categories and 8 registered teams
- [x] Added two live announcements and left the existing Austin venue and club untouched
- [x] Verified with PHP 8.5 lint, a full `migrate:fresh --seed` on a throwaway SQLite database, and a second idempotent run; 10 ranked players, 20 matches, 4 courts, 8 bookings and 3 open-play sessions are present

Demo logins (password `Password123!`): `player@courtflex.test`, `owner@courtflex.test`, `staff@courtflex.test`, `organizer@courtflex.test`.
Additional players use the same password: `mia.santos@courtflex.test`, `liam.cruz@courtflex.test`, `sofia.navarro@courtflex.test`, `bea.reyes@courtflex.test`, `noah.garcia@courtflex.test`, `ava.mendoza@courtflex.test`, `ethan.lim@courtflex.test` and `marco.villanueva@courtflex.test`.

Re-run the showcase without duplicating matches:

```bash
cd backend
../.php85/php.exe artisan db:seed --class=DemoShowcaseSeeder
```

### Open play session detail revamp (2026-11-10)

- [x] Rebuilt `/sessions/:id` around a ticket-style hero with venue, organizer, date, time, level, duration, entry fee, capacity and live status
- [x] Added a sticky registration rail on desktop that becomes the first action after the hero on phones
- [x] Split the page into focused cards: session overview, practical details, host tools and the coming-players roster
- [x] Added a capacity rail, spots-left treatment, waitlist/full state and a stronger joined-player confirmation surface
- [x] Added deterministic initial avatars, a `You` marker, checked-in and waitlist states to the roster
- [x] Kept the existing join, waitlist, leave, cancel and host-run/edit actions, offline handling, toast messages and API contracts
- [x] Updated the loading skeleton to mirror the new two-column layout
- [x] Verified with focused ESLint, Prettier, `pnpm --filter @courtflex/player typecheck`, the production build and `git diff --check`

### Edit profile revamp (2026-11-10)

- [x] Rebuilt `/me/profile` as a premium settings sheet with a live player-card preview sticky beside the form on desktop
- [x] Moved the preview ahead of the form on phones so changes are visible while editing
- [x] Split identity, play style and privacy into clear sections with live avatars, photo upload, name, level, bio counter, formats, preferred times and visibility cards
- [x] Restyled the home-location form as a dedicated rankings card with verification status, current barangay and clearer save state
- [x] Preserved profile save, avatar upload/remove, location save, field validation, offline disabling, toasts and API contracts
- [x] Added a layout-matched loading skeleton
- [x] Verified with focused ESLint, Prettier, `pnpm --filter @courtflex/player typecheck`, the production build and `git diff --check`

### Log a match revamp (2026-11-10)

- [x] Rebuilt `/matches/new` as a numbered match-setup sheet: game, players, format, then serve and scorekeeper
- [x] Added a live match card beside the form on desktop and at the end of the form on smaller screens
- [x] Replaced the generic team pickers with side-coloured lineups, empty-slot prompts, initials, a `You` marker, debounced player search and inline results
- [x] Replaced the match/category segmented controls with descriptive choice cards and side-specific serve choices
- [x] Added visual points, games and scoring choices while preserving the existing match format payload
- [x] Added roster progress, readiness state, venue/court and scorekeeper summaries to the review card
- [x] Kept the venue/court flow, `?venue=` handling, validation, scorer fallback, offline disabling and API contract
- [x] Removed the old inline page implementation and kept the route stable through a re-export
- [x] Verified with focused ESLint, Prettier, `pnpm --filter @courtflex/player typecheck`, the production build and `git diff --check`

### Public open play and rankings (2026-11-10)

- [x] Opened `GET /open-play` and `GET /open-play/{session}` to visitors while keeping join, waitlist and leave behind player authentication
- [x] Kept signed-in scope filtering, `my_registration`, host management and participant detail through the same compat contract
- [x] Moved `/sessions` and `/sessions/:sessionId` into the public app shell so visitors see the real session board and details
- [x] Hid member-only tabs from visitors and added a clear browse-first state, with sign-in and create-account actions on the session card
- [x] Preserved the intended destination through registration, sign-in and onboarding so a new player returns to the session they picked
- [x] Added real upcoming open-play sessions to the landing page under "Next on court"
- [x] Added Open play and Rankings to the public header and moved Rankings into the Play footer group
- [x] Added a public rankings section on the landing page linking to the existing public leaderboard
- [x] Verified with focused ESLint, Prettier, `pnpm --filter @courtflex/player typecheck`, the production build, PHP lint and the public open-play feature test

### Player home revamp (2026-11-10)

- [x] Rebuilt `/home` around a single next-game stage with date tile, court-time focus, booking code and one clear booking or session action
- [x] Added a personal momentum card with doubles or singles rating, sparkline, last-match movement, record, form and city rank
- [x] Replaced the four large shortcut cards with one compact command rail for courts, open play, match logging and bookings
- [x] Turned open play and courts into swipeable, image-led discovery rails on phones and aligned grids on larger screens
- [x] Reworked the greeting, section actions and lower court/club/match layout for a clearer mobile first screen and less repetition
- [x] Added responsive section actions, full-width empty states and role-safe stats, clubs and matches fallbacks when data is unavailable
- [x] Verified with focused ESLint, Prettier, `pnpm --filter @courtflex/player typecheck`, the production build and browser checks at 320, 390, 834, 1024, 1280 and 1440px

### Notification center (2026-11-10)

- [x] Removed the global announcement strips from the signed-in player shell and public player pages
- [x] Added a notification bell to the mobile top bar and the desktop sidebar, with a capped unread badge
- [x] Combined personal notifications with live CourtFlex announcements in one filtered inbox
- [x] Added booking, match, tournament, club, social and update treatments with relative timestamps and unread states
- [x] Added individual read behavior, mark-all-read, local announcement seen state and a clear all-caught-up state
- [x] Made the inbox a bottom sheet on phones and a focused right-side panel on larger screens, with loading, partial-failure and retry states
- [x] Kept the existing notification and announcement API contracts and the Super Admin publishing flow unchanged
- [x] Verified read counts, mark-all persistence across reloads, filter layouts from 320px up, no horizontal overflow and no browser errors

### Owner portal premium consistency pass (2026-11-10)

- [x] Removed the desktop top bar so the owner workspace starts at the same height and with the same six-wide `max-w-6xl` content frame as the player app
- [x] Moved the venue switcher into the desktop sidebar identity block while keeping it in the phone header, and sized its menu to the viewport
- [x] Added shared `PortalPage`, `PortalSection`, action-link and eyebrow primitives so every owner route shares one gutter, heading and card rhythm
- [x] Rebuilt Today around layered metric, receipt, court-board, up-next, open-play and collections panels with consistent row spacing
- [x] Upgraded Bookings to a floating calendar toolbar and board surface, and moved the player-aligned day controls into one unit
- [x] Rebuilt Matches and Tournaments as responsive card grids with live counts, status treatments, scores, entry progress and clear next actions
- [x] Added court and staff summary rails, plan-capacity meters and card-based role guidance
- [x] Rebuilt Settings as left-aligned four-wide sections with icons, consistent form padding and a compact sticky save bar inside the shared frame
- [x] Rebuilt Plan & billing as a two-column plan hero and entitlement panel, with invoices below
- [x] Rebuilt Payments summary surfaces in the shared ledger and aligned the owner page to the standard frame
- [x] Wrapped session detail and editing in the same panel and section language, and upgraded the shared session form sections
- [x] Polished the venue picker, in-layout access fallback and owner loading/empty states
- [x] Preserved all routes, permissions, API calls, forms, dialogs, filters, query parameters and booking/payment behavior
- [x] Verified with Prettier, focused ESLint, portal TypeScript typecheck, `git diff --check` and the production owner build

## Design notes

- Navigation is a fixed grouped sidebar from 1024px up and a floating glass dock below that.
- Page titles, section titles and metrics all come from the shared UI package.
- Cards use one surface language: thin court-line borders, deep translucent fill, soft top highlight.
- Gold marks player primary actions; green marks venue and admin identity, live status and success.
- Phone layouts keep primary actions full-width and above the bottom dock.
