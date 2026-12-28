# CourtFlex release report: master enhancement

December 24, 2026. This is the hand-off for the master enhancement brief, Phases 0–8. Every phase's full report, with its files and tests, is in [MASTER_ENHANCEMENT_PLAN.md](MASTER_ENHANCEMENT_PLAN.md); this document collects the final deliverables.

**Status: ready to deploy after your review.** Nothing is committed, pushed or deployed. Both repositories are on `master` with uncommitted changes, which also include the earlier production enhancement work ([PRODUCTION_ENHANCEMENT_AUDIT.md](PRODUCTION_ENHANCEMENT_AUDIT.md)).

## Contents

1. [Production readiness](#1-production-readiness)
2. [Automated test results](#2-automated-test-results)
3. [Phase 8 checklist, with the test for each item](#3-phase-8-checklist)
4. [Role and permission matrix](#4-role-and-permission-matrix)
5. [Ranking eligibility](#5-ranking-eligibility)
6. [Community feed and advertisements](#6-community-feed-and-advertisements)
7. [Notification workflow](#7-notification-workflow)
8. [User management](#8-user-management)
9. [Feedback management](#9-feedback-management)
10. [Branding assets](#10-branding-assets)
11. [App updates (PWA)](#11-app-updates-pwa)
12. [Email templates](#12-email-templates)
13. [Security audit](#13-security-audit)
14. [Performance](#14-performance)
15. [Database schema, ERD and API reference](#15-database-schema-erd-and-api-reference)
16. [Migrations and rollback](#16-migrations-and-rollback)
17. [Deployment checklist](#17-deployment-checklist)
18. [Known limits and follow-ups](#18-known-limits-and-follow-ups)

---

## 1. Production readiness

| Area | State |
|---|---|
| Backend tests | All pass on SQLite and MySQL 8.4 (section 2) |
| Frontend tests, type check, lint, builds | All pass |
| Migrations | 12 new, all additive. Rehearsed forward, back and forward on MySQL 8.4 with realistic data: existing data unchanged |
| Security | Every new route checked for role and ownership. Two bugs fixed before release (section 13) |
| Performance | The ranking boards, stats page and accounts list now cost a fixed number of queries (section 14) |
| Layout | 72 pages across six roles in the browser: no crashes, server errors or sideways scrolling |
| App updates | Tested in the browser: an installed app updates and keeps its sign-in and all offline data |
| Production data | No resets, no rating recalculation, no deletions. The ranking report command only reads |

**Before deploying, you need to:** set `APP_NAME` and `TRUSTED_PROXIES` in production, take a database backup, and run the migrations. Section 17 has the full list.

## 2. Automated test results

| Suite | Result |
|---|---|
| Backend, SQLite (parallel) | **1,285 of 1,286 passed**, 1 skipped (the Google token test skips without OpenSSL key generation, as it always has) |
| Backend, MySQL 8.4 (full suite) | **1,285 of 1,286 passed**, 1 skipped, same as SQLite (42 minutes) |
| Frontend unit tests | 314 of 314 passed: api 36, player 12, portal 266 |
| Type check and lint | Pass. Lint has 0 errors and the 6 warnings that were there before |
| Builds | Player, owner portal, staff portal and admin all build |
| Migration rehearsal, MySQL 8.4 | 12 forward, 12 back, 12 forward. Data in 38 existing tables unchanged at each step |
| Browser walk-through | 72 pages, six roles, 390 and 1280 px: every page renders |

Backend tests grew from 1,207 before this brief to 1,286.

## 3. Phase 8 checklist

Each item from section 8 of the brief, and what proves it. Test files are in `pickleball-booking-app/tests/Feature/`.

### 8.1 Rankings

| Check | Proof |
|---|---|
| Zero matches: unranked | `RankingEligibilityTest`: "a player with no rated matches is unranked and left off the board" |
| One match: provisional | `RankingEligibilityTest`: "voiding a rated match ... makes the player provisional again", and the stats test |
| Ranked after the second match | `RankingEligibilityTest`: "the second rated match moves the rating and ranks the player" |
| Wins and losses move points correctly | `RankedOpenPlayTest`: exact ratings after each result (1216 and 1184) |
| A repeated submission never counts twice | `RankingEligibilityTest`: "completing the same match again never rates it twice"; `RankedOpenPlayTest`: "recording the same ranked result again changes nothing" |
| Cancelled matches don't count | **New:** `RankedOpenPlayTest`: "a match stopped by cancelling a ranked session never counts" |
| Voiding updates eligibility | `RankingEligibilityTest`: two voiding tests |
| A correction recalculates | `RankedOpenPlayTest`: "correcting the winner of a ranked result recalculates it from the earlier ratings" |
| Offline sync stays idempotent | `GeographicRankingsTest`: "the same rating change never moves a player twice after offline retries"; `OfflineWorkflowsSyncTest` |
| Geographic boards stay consistent | `GeographicRankingsTest`: each scope lists only its area; deterministic tie breaks |

### 8.2 Community feed

| Check | Proof |
|---|---|
| Admin and System Admin can post | `CommunityFeedTest`: "an admin posts as CourtFlex", "a system admin posts too" |
| Players, owners, staff and organizers can't | `CommunityFeedTest`: "only CourtFlex administrators post: players, owners, staff and organizers are refused" |
| Others react, comment and share | `CommunityFeedPublishingTest`: four reactions, shares; `CommunityFeedTest`: comments |
| Tagged people are told, once | `CommunityFeedPublishingTest`: "tagged people show on the post and are told once, however often it is saved" |
| Drafts tell nobody | `CommunityFeedPublishingTest`: "a draft stays out of the feed and tells nobody until it is published" |
| Expired and archived posts | `CommunityFeedPublishingTest`: "an expired or archived post leaves the feed but stays in the admin list" |
| Restricted posts through shared links | `CommunityFeedPublishingTest`: "a members-only post opened from a shared link needs an account" |
| Unauthorized requests refused | Route middleware plus the tests above; Phase 7 route review |

### 8.3 User management

| Check | Proof |
|---|---|
| Players, owners with staff, organizers in their tabs | `AdminUserDirectoryTest`: "each tab lists its own kind of account", "owners show each venue plan and their staff", "organizers show their organization" |
| Subscription details per venue | `AdminUserDirectoryTest`: owners tab and plan filters |
| Organizer subscriptions | No organizer plans exist (decision 4), so the tab shows "No subscription" |
| Search, filters, pages | `AdminUserDirectoryTest`: "search, filters, sorting and pages" group |
| Place column with real location codes | **New (Phase 7):** `AdminUserDirectoryTest`: "each player row shows their city and province, with real numeric place codes" |
| Permissions and sensitive data | Admin-only routes; System Admin accounts protected (`DeletionAndAdminAccountTest`); responses built field by field |

### 8.4 Feedback

| Check | Proof |
|---|---|
| Signed-in people send it, and it's stored | `FeedbackTest`: "a player sends feedback with a screenshot, kept on the private disk" |
| Admins manage the inbox | `FeedbackTest`: "only Admins open the inbox" and the workflow tests. System Admins stay out by decision 6 |
| Nobody reads another person's feedback | `FeedbackTest`: "people see only their own feedback, never the Admin notes" |
| Admin notes stay private | Same test, plus the browser check in Phase 4 |
| Attachments validated | `FeedbackTest`: "screenshots must be images" |
| Status changes recorded | `FeedbackTest`: workflow and history tests |
| Notices delivered | `FeedbackTest`: "the sender is thanked once and the Admins are told"; `EmailNotificationsTest` |

### 8.5 Branding and installed apps

| Check | Proof |
|---|---|
| Favicon in tabs, publicly reachable | Phase 5: tags in all three apps and prerendered pages; files return 200 |
| Consistent branding | Phase 5: one generated icon set from the official mark; docs page tests check the logo and favicon |
| Google can fetch it | `robots.txt` allows it; 96 px PNG and a 16/32/48 ICO, as Google asks |
| Valid manifest | Phase 5: all 10 icons exist at the sizes declared, with content hashes |
| New installs use the new icon | Manifest icons have new addresses, so new installs fetch them |
| App updates work | **New (Phase 8, browser):** the update prompt appeared for a new release, and "Update now" switched to it |
| Offline data survives updates | **Same test:** all 17 offline tables kept every row; sign-in kept; the app opened offline afterwards |
| Readable in light and dark | Phase 5 browser check |

### 8.6 Email

| Check | Proof |
|---|---|
| Logo, phone width, images blocked | Phase 6 browser renders at 390 and 1100 px, and with images blocked |
| Links work | `EmailNotificationsTest`; fallback link under every button |
| Signed links | **New:** the unsubscribe link works behind the proxy and can't be pointed at someone else (`EmailNotificationsTest`). Unsubscribe links don't expire on purpose: mail apps keep them. Sign-in codes and reset links do expire: **new** `ProductionReadinessSecurityTest`: "an expired email code is refused even when it is typed correctly" and "a password reset link stops working once it is too old or has been used" |
| Queue works | `SmtpFailoverTest` 10; every email uses the existing job, which waits for the database save |
| Failures handled | `SmtpFailoverTest` 2–8: provider failover, both providers down, invalid settings |
| No duplicates | `EmailNotificationsTest` (`email_dispatches`); `SmtpFailoverTest` 10b, 12, 12b |
| Real email apps | **Not checked from here.** Send a test from the admin email settings to Gmail, Outlook and Apple Mail |

### 8.7 Regression

The full backend suite covers sign-in, role dashboards, bookings, open play, tournaments, live scoring, umpire assignments, rankings, payments, subscriptions, public APIs, notifications and offline sync, and it passes on SQLite and MySQL. The browser walk-through opened every page without an ID for player, organizer, owner, desk staff, scorer and Admin. DUPR isn't integrated, so there's nothing to check.

**A bug found in this phase:** closing an open play session with two or more matches crashed in development and tests, and cost an extra query per match in production. Each match now gets the session that's already loaded. Found by the new cancelled-match test.

## 4. Role and permission matrix

New and changed features only. The existing matrix for bookings, courts and venues is in the backend's `docs/RBAC_PERMISSION_MATRIX.md` and is unchanged.

| Action | Visitor | Player | Organizer | Owner | Staff | Admin | System Admin |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Read public feed posts | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Read members-only posts | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| React, comment, share | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Publish, edit, schedule, pin feed posts | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ (API) |
| Tag people in posts | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ (API) |
| Moderate the feed | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ (API) |
| Send feedback | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Read own feedback (never notes) | ❌ | ✅ | ✅ | ✅ | ✅ | — | — |
| Feedback inbox, notes, status | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| User directory, verify email | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Change a System Admin account | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (own panel) |
| View rankings | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Make a session count toward rankings | ❌ | Host | Host | Host | Host | ❌ | ❌ |
| Change the matches needed to rank | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Notification settings (own) | ❌ | ✅ | ✅ | ✅ | ✅ | — | — |

**Host** means whoever runs that open play session, before its first result. Staff can host only with the venue's open play permission. The admin app has no Notifications page, so Admins and System Admins have none.

**System Admins** keep their separate panel and can't sign in to the admin app (decision 6). The server lets them run the feed, but only through the API. Whoever runs the feed day to day uses an Admin account.

## 5. Ranking eligibility

- **The rule:** a player is ranked after 2 rated matches in a format. Singles and doubles count separately. Admins can change the number under Competition, as `minimum_matches`.
- **Statuses:** "unranked" with no rated matches, off the board. "Provisional" with fewer than the minimum, listed apart and without a place. "Ranked" at the minimum or more.
- **What counts:** competitive matches, tournament matches, and open play when the host switched "Counts toward rankings" on before the first result. Casual matches, cancelled and voided matches never count.
- **First matches:** below the minimum, wins and losses are recorded, but points don't move.
- **History:** every rating change is a row in `match_rating_changes`, with its revision. A correction adds a reversal and a new revision rather than editing history. A void reverses it.
- **Existing players:** unchanged. `php artisan rankings:eligibility-report --csv` lists who the rule affects without changing anything. Recalculating old ratings needs your separate approval.

## 6. Community feed and advertisements

- **Who posts:** only Admins, as "CourtFlex", and System Admins through the API. Players, organizers, owners and staff get "403".
- **Kinds of post:** community, court ad, open play, tournament, event, club update, promo, announcement, advertisement, system advisory and featured club.
- **Fields:** title, a button label and link (`https://` only), sponsored label, pinned with priority, start and end times, and public or members-only.
- **Life of a post:** stored as draft, published, hidden (by moderation) or archived. A published post shows as "scheduled" before its start time and "expired" after its end time. Drafts and scheduled posts are hidden from the feed and tell nobody. A scheduled post goes live at its time, and only then are its tags told.
- **Tagging:** players, owners and organizers can be found by name. The search shows only name, role, photo and venue or club. Each tagged person is told once, in the app and by email when their setting is on.
- **Reactions:** four kinds, one per person, changeable. Shares count once per person, and only on live posts.
- **Ads:** paid advertising isn't billed. As the earlier brief required, sponsored posts are labeled but have no pricing. Feed posts stay in their own tables (decision 1). The older `advertisements` banner screen is unchanged.

## 7. Notification workflow

1. **An event happens**, such as a booking change, a result to confirm or a tag. The app writes an in-app notice when the person's in-app switch for that kind of update is on.
2. **The email copy:** when the person's email switch is on, the same notice is queued as an email. It's sent after the database save, only to active accounts with a confirmed email, and once per event, tracked in `email_dispatches`.
3. **Account emails** (password changed, suspended, reactivated, billing, feedback replies) always go out.
4. **Delivery:** the queue worker sends through Mailtrap, then Mailjet if that fails, and logs every attempt.
5. **The person's choice:** every settings-based email has "Stop emails like this", and inboxes show their own one-click unsubscribe. The Notifications page sets both switches for each kind of update.
6. **Scheduled:**

| Command | When | What |
|---|---|---|
| `notifications:send-reminders` | Hourly | Booking, open play and tournament reminders 2–24 hours ahead; trial ending in 3 days |
| Tag notices for scheduled posts | Every minute | Tells tagged people when a scheduled post goes live |
| Renewal invoices | Existing daily job | The invoice email is the renewal reminder, 7 days ahead |
| Expired subscriptions | Existing nightly job | Each owner is told |

**Defaults:** booking emails on; match, tournament, club, comment and news emails off until each person turns them on.

## 8. User management

**Admin app, Users:** four tabs.
- **Players:** rating, matches, place, club.
- **Owners and staff:** each venue with its plan, status and staff, with staff listed under their owner, never as owners.
- **Organizers:** organization, running events, "No subscription".
- **All accounts.**

**Tools:** search, filters (status, verified, place, club, plan, subscription status, registration dates), sorting including last active, pages.

**An account page shows:** profile, roles, bookings, matches, payments, suspensions and an activity history. Admins can confirm an email by hand, which is logged in the audit log. System Admin accounts can't be changed, and an Admin can't change another Admin's email.

**Last active:** recorded at most every 5 minutes per person.

## 9. Feedback management

- **Sending:** players, organizers, owners and staff send feedback from their app's Feedback page. It has a category, subject, details, an optional rating, up to 3 screenshots (JPG, PNG or WebP, 5 MB each), and the page and app version. Limit: 5 an hour and 15 a day.
- **Privacy:** screenshots are kept on the private disk and served only to the sender and Admins, never cached. People see their own feedback and its status; Admin notes never leave the admin app.
- **Categories:** general, bug, feature, design, performance, booking, ranking, open play, tournament, subscription, payment and other.
- **Inbox (Admins):** totals by status and category with the average rating, search, filters, assignee and priority (low to urgent). Statuses are new, under review, in progress, resolved and closed, plus archiving.
- **History:** every status change is recorded with who made it.
- **Notices:** the sender gets "We received your feedback" and "Your feedback was resolved". Admins get one notice per new item.

## 10. Branding assets

| Asset | Source | Used for |
|---|---|---|
| The mark | `CourtFlex/logo/courtflexnew/courtflex-app-icon.webp` | Every icon and favicon |
| Wordmark, dark backgrounds | `packages/ui/src/assets/courtflex-logo.png` | App headers, dark theme |
| Wordmark, light backgrounds | `packages/ui/src/assets/courtflex-logo-light.png` | App headers, light theme |
| App icons, 96–512 px, regular and maskable | `apps/player/public/icons/` | Installed apps |
| `favicon.ico` (16, 32, 48) and `favicon.png` (96) | Each app's `public/` and the backend's `public/` | Browser tabs, Google |
| Apple touch icon (180 px) | `apps/player/public/icons/`, backend `public/brand/` | iPhone and iPad home screens |
| Email logo (480×84, shown at 200×35) | backend `public/brand/courtflex-logo-email.png` | Every email |
| Backend mark (256 px) | backend `public/images/courtflex_logo.png` | System Admin panel and docs pages |

Regenerate everything with `python scripts/generate-app-icons.py`. The old paddle logos in `logo/` are kept as an archive and used nowhere.

## 11. App updates (PWA)

- **How an update reaches people:** a new deploy changes the service worker. Open apps check on launch, on focus (at most once a minute), when they come back online, and every hour. They then show "A new version of CourtFlex is ready".
- **"Update now":** first sends any queued offline work. If some can't be sent, the person is asked before updating. Only the app's files change, so sign-ins and offline data stay. This was tested end to end in Phase 8.
- **"Later":** the prompt returns at the next check.
- **Icons on installed apps:** Android updates the icon within days, desktop within a day or two. iPhone and iPad need the app removed and added again; browsers allow nothing else.
- **Offline data:** stored in IndexedDB (`courtflex_offline_v1`, schema version 20). It's upgraded in place by `packages/api/src/offline/database-migrations.ts`, never cleared by an update.

## 12. Email templates

One layout for all: `resources/views/mail/transactional.blade.php`, with a plain-text version in `transactional-text.blade.php`.

| Email | Trigger | Can be switched off |
|---|---|---|
| Welcome to CourtFlex | A player's email is confirmed | No |
| Your password was changed | Any password change | No |
| Account suspended / active again | Admin action | No |
| Renewal invoice ready | Invoice issued | No |
| Payment received | Invoice marked paid | No |
| Plan changed / trial extended | Subscription change | No |
| Trial ends soon | 3 days before | No |
| Subscription expired | Nightly job | No |
| We received your feedback / resolved | Feedback | No |
| Booking confirmations, receipts and reminders | Existing booking flow, reminder job | Yes, "Bookings" (on by default) |
| Every in-app notice: matches, tournaments, clubs and open play, comments, news and mentions | The notice | Yes, per kind (off by default) |
| Sign-up codes, password reset, organizer and owner sign-up | Existing | No |

**Each email has:** the logo, a button with a fallback link, the support address, website, privacy and terms links, a plain-text version, and an unsubscribe link and header when the email can be switched off.

## 13. Security audit

**Checked:**
- **Roles on every route:** every new route needs the right role, except public ranking and feed reads and the signed unsubscribe link.
- **Ownership:** feedback, screenshots, feed posts and comments.
- **Uploads:** feedback screenshots and feed photos are images only, with limited size and dimensions. Feed photos are redrawn without camera data.
- **Unsafe output:** no unescaped user text in emails or apps. The legal page HTML is cleaned with an allowlist on save.
- **Private data in responses:** responses are built field by field, and passwords, tokens and two-factor secrets stay hidden.
- **Rate limits:** feedback, feed posts, comments, reactions, reports, tag search and email verification by hand.
- **Audit log:** feed publishing and moderation, email verification by hand, and System Admin protection.

**Fixed during this brief:**
1. **Phase 1:** an Admin could change or deactivate a System Admin account. Now refused.
2. **Phase 7:** the unsubscribe link signed the full `https://` address. Behind nginx without `TRUSTED_PROXIES`, every link would have been refused. Now only the path is signed.
3. **Phase 8:** new tests prove expired sign-up codes and old or used reset links are refused.

**Still to do on the server:** set `TRUSTED_PROXIES` to the nginx container's network. Without it, Laravel logs the proxy's address instead of the visitor's, which also weakens rate limits per address.

## 14. Performance

| Page | Before (10 → 50 players) | After |
|---|---|---|
| Ranking board | 153 → 720 queries | about 20, flat |
| Player stats (8 boards) | 1,055 → 4,792 | 170, flat |
| Admin "All accounts" | 133 → 643 | 9, flat |
| User directory tabs, feedback inbox, feed lists, tag search, account page, community feed | — | 3 to 27, flat |

Other measures:
- **Last active:** recorded at most once every 5 minutes, through a cache key.
- **Ranking snapshots:** written once per board a day.
- **Emails:** sent by the queue, never during the request.

**At larger scale:** boards still read every player into memory on each visit. Past several thousand active players, build them on a schedule instead.

## 15. Database schema, ERD and API reference

These are generated from the code on every page load, so they're always current. The Phase 8 check found every new table, column and route listed.

| Document | Address on the backend |
|---|---|
| Database schema and ERD, grouped by area | `/docs-data-model` |
| API reference (every route, method, middleware and request rules) | `/docs-api-endpoints` |
| Workflows | `/docs-work-flow` |

**New tables:**
- **Feed:** `feed_post_tags`, `feed_shares`.
- **Feedback:** `feedback`, `feedback_attachments`, `feedback_notes`, `feedback_status_changes`.
- **Email:** `email_dispatches`.

**New columns:**
- **Rankings:** `rating_rules.minimum_matches`, and `match_rating_changes.revision`, `result`, `eligible`, `reason`, `reversal_of_id`.
- **Open play and users:** `open_play_sessions.is_ranked`, `users.last_active_at`.
- **Feed posts (`feed_posts`):** `title`, `cta_label`, `cta_url`, `is_sponsored`, `is_pinned`, `priority`, `expires_at`, `shares_count`.

The tables from the earlier brief are listed in [PRODUCTION_ENHANCEMENT_AUDIT.md](PRODUCTION_ENHANCEMENT_AUDIT.md).

**API compatibility:**
- **New fields are optional**, so older installed apps keep working.
- **The old user list** still answers when no tab is sent.
- **New addresses:** `/feedback`, `/admin/feedback`, `/feed/people`, `/feed/{post}/shares`, `/admin/users?tab=`, `/admin/users/{user}/verify` and `/email/unsubscribe/{user}/{category}`.

## 16. Migrations and rollback

Production has none of the 12 new migrations, from both briefs:

```
2026_12_22_170000_add_ranking_snapshots_and_location_history
2026_12_23_005938_create_match_result_submissions_table
2026_12_23_021951_create_umpire_assignments_table
2026_12_23_100000_create_legal_documents_and_acceptances
2026_12_23_110000_create_event_court_bookings_table
2026_12_23_110100_add_payment_ownership_and_tournament_ledger
2026_12_23_120000_create_community_feed_tables
2026_12_23_130000_add_ranking_eligibility_columns
2026_12_23_140000_extend_community_feed_for_platform_posts
2026_12_24_090000_add_last_active_at_to_users
2026_12_24_100000_create_feedback_tables
2026_12_24_110000_create_email_dispatches_table
```

**They only add.** New tables and columns, with defaults for existing rows: 2 matches to rank, sessions not ranked, not pinned. Nothing is renamed or dropped.

**Rehearsal:** on MySQL 8.4 with realistic data in 38 tables: forward, back, forward. Existing data was identical at every step.

**Deploy:**
1. Back up first with the admin Database Backups page, or `mysqldump --single-transaction`, and check the file opens.
2. Run the migrations. With Docker, the `migrate` container runs `php artisan migrate --force --isolated` on deploy; check its log. Otherwise run that command yourself.
3. `php artisan migrate:status`: nothing pending.

**Roll back, only if needed:**
1. Deploy the previous code.
2. `php artisan migrate:rollback --step=12 --force`.
   - This **deletes** what the new tables hold: feed tags and shares, feedback with its screenshots' records, the email send log, umpire assignments, result submissions, legal acceptances, event court bookings and ranking revisions.
   - The screenshot files stay on disk.
   - Export what you need first.
3. Once emails have gone out, rolling back `email_dispatches` means a retry could send an email again.

Never use `migrate:fresh`, `db:wipe` or `migrate:reset` on production.

## 17. Deployment checklist

**Before:**
- [ ] Review and commit both repositories (nothing is committed yet).
- [ ] Back up the production database.
- [ ] Optional but recommended: run the migrations on a copy of the production database, then `php artisan rankings:eligibility-report --csv` to see who the ranking rule affects.
- [ ] Production `.env`:
  - `APP_NAME=CourtFlex`, because emails use it as the sender name.
  - `TRUSTED_PROXIES` set to the nginx network.
  - `APP_URL=https://courtflex.online`, because unsubscribe links are built from it.
  - `MAIL_FROM_ADDRESS=support@courtflex.online`, an inbox you read.
- [ ] DNS: add Mailtrap's `include:` to SPF. Keep DMARC at `p=none` for a few weeks, then move to `p=quarantine`.

**Deploy:**
- [ ] Build the frontends (`pnpm build`) and deploy them with the backend.
- [ ] Migrations: the `migrate` container runs them; check its log, then `php artisan migrate:status`.
- [ ] `php artisan optimize:clear`, then the usual caches.
- [ ] Restart the `queue` and `scheduler` containers so they load the new code.

**After:**
- [ ] `php artisan schedule:list` shows `notifications:send-reminders` hourly and the tag notices every minute.
- [ ] Sign in as a player, owner, staff member, organizer and Admin. Open the feed, Feedback and Notifications pages.
- [ ] Send a test email from the admin email settings to Gmail, Outlook and Apple Mail. Check the logo and the unsubscribe link.
- [ ] Open an existing installed app: it offers the update, and offline data stays.
- [ ] Google Search Console: inspect `https://courtflex.online/` and request indexing (section 10).

## 18. Known limits and follow-ups

**Your decisions:**
- **Email defaults:** turn on match, tournament and club emails for everyone? They're off until each person opts in.
- **Old ratings:** recalculate them under the new rule? The report shows who's affected; nothing changes without your approval.
- **Earlier questions:** deleting a venue's last court photo, and whether new venues go live without approval.
- **Legal text:** final legal wording for the privacy policy and terms.

**Not checked from here:**
- How emails look in real email apps.
- Icons on real phones.
- Google results.
- The live server's `.env` and code.

**Small fixes, from before this work, found in the Phase 8 walk-through.** The pages work, but each makes a request the server refuses:
1. **Player Tournaments page:** asks for hosting options even when the person can't host (403).
2. **Staff Today page:** asks for the daily report without the reports permission (403).
3. **Player card:** asks for the location list before a country is chosen (422 with test data).

**At larger scale:** build the ranking boards on a schedule rather than per visit (section 14).
