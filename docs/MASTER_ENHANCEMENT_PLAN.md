# CourtFlex master enhancement: audit and plan

Phase 0, December 23, 2026. Nothing in the app has been changed yet.

This builds on `PRODUCTION_ENHANCEMENT_AUDIT.md`. That work is finished but not committed or released.

## Summary

Most of the brief extends features that already exist. Two parts are missing completely: private feedback and organizer subscriptions.

The audit found one serious security hole: **an Admin can take over, suspend or delete a System Admin account.** It should be fixed before anything else.

Six decisions are needed. They are listed next, each with a recommendation.

## Decisions needed

| # | Question | Recommendation |
|---|---|---|
| 1 | The brief wants feed posts stored in the `advertisements` table. The feed built earlier has its own tables for posts, photos, reactions, comments and reports. Move it or keep it? | **Keep the feed tables.** `advertisements` holds the live home banners: a photo is required and text is limited to 160 characters. Changing it puts a live feature at risk and adds no function. Admins would still manage posts and ads side by side |
| 2 | Open play matches are always saved as casual, so they never affect rankings. Should they? | **Let the host choose per session** with "Counts toward rankings", off by default. Existing sessions stay unranked |
| 3 | Singles and doubles have separate ratings. Is the two-match rule separate too? | **Yes, separate.** Two singles matches unlock the singles ranking only |
| 4 | The brief refers to existing organizer subscriptions. There are none: plans belong to venues only. Build them? | **Not yet.** Show "No subscription" for organizers. Building them needs your plans, prices and limits |
| 5 | Three different logos are in use. Is the green ball logo in `logo/courtflexnew/` the official one? | **Yes.** It is the newest and most of the app already uses it |
| 6 | System Admins use a separate, older panel. In the admin app they can open only backups and error logs. Where do they get the new pages? | **Open the feed, user and feedback pages in the admin app to System Admins** and keep their panel for system tools. The alternative is building every page twice |

## How the system works today

- **Backend:** Laravel 13, one API with separate routes per role. `role:` middleware and in-controller checks enforce access.
- **Frontend:** three React apps (player and organizer, venue portal, admin) sharing the `api`, `ui` and `features` packages. The System Admin panel is a separate Laravel page.
- **Rankings:** `MatchEngine` applies Elo rating changes when a match becomes official and records each one in `match_rating_changes`.
- **Notifications:** `NotificationService` stores in-app notices, respects preferences and can prevent duplicates. Pages check for new ones regularly. There are no push notifications.
- **Email:** one shared template, sent through a main and a backup provider, with a delivery log.

## What was found

"Proven" means a temporary test showed it. "Read" means it was found in the code.

### Security

| Finding | Severity | Evidence |
|---|---|---|
| An Admin can change a System Admin's email address, which allows a password reset to the Admin's own inbox. An Admin can also suspend or delete the account | **Critical** | Proven: all four requests succeeded. The same code is on GitHub's `master`, so the live site probably has it |
| Outside production, the full text of some emails, including codes and reset links, is written to the log. This is deliberate for development, but unsafe on a shared test server | Medium | Read |

### Rankings

| Finding | Severity | Evidence |
|---|---|---|
| Players with no matches get an official rank | High | Proven: three players with 0 matches were ranked 1, 2 and 3 |
| The first match already changes ratings | High | Read |
| The board counts all matches, including casual ones and both singles and doubles, when deciding who is new | High | Read |
| Voiding a match can leave a win behind when the rating change was 0. Under the new rule every first match has a change of 0, so this would become common | High | Proven |
| New admin accounts start at 1500 instead of 1200 | Low | Read |
| The older public ranking list and the offline copy also include players with no matches | Medium | Read |
| Two of the brief's ideas are already in place: each match can change ratings only once, and a match is locked while it is processed | Good | Read |

The current "matches to be ranked" setting is 5 by default. It also controls how fast new players' ratings move. The plan adds a separate minimum of 2, so that speed doesn't change.

### Community feed

| Brief | Today |
|---|---|
| Only Admin and SysAdmin post | Players, venues, clubs and organizers can post too |
| Reactions: Like, Love, Celebrate, Support | One reaction per person, and only Like |
| Comments, replies, own edits, moderation | Built |
| Share | Built: phone share menu or copy link |
| Tagging and tag notices | Missing |
| Drafts, scheduling, expiry, pinning, title, button | Missing |
| Share counter | Missing |

The feed was never released, so narrowing who can post takes nothing away from real users.

### User management

- One list holds every role. The API loads **every account** into memory and filters it there, and the page splits the result into pages. This will slow down as accounts grow.
- Subscriptions belong to venues and are managed on the billing page. They don't appear on the owner's account.
- "Last active" isn't stored anywhere.
- Audit history, suspension with a reason, and password reset already exist.

### Feedback

Nothing exists. It needs new tables.

### Branding

| Place | Logo used |
|---|---|
| App pages, browser tab, icons in the code | Green ball (new) |
| Icon on the live site for installing the app | **Old neon icon** |
| Emails, System Admin panel, API docs, backend browser tab | **Old paddle logo** |

- `scripts/generate-app-icons.py` reads two source files that no longer exist, so icons can't be regenerated. It must point to the files in `logo/courtflexnew/`.
- The browser icon has no 96×96 size. The 64×64 label on two apps points to a 512×512 file.
- The live site is reachable by Google: the homepage, icon and `robots.txt` all load, and there is one browser icon declaration. The live tab icon is already the new one.

### Email

- One clean, phone-friendly template exists, but it has the old logo, a "Night session" label, no plain-text version, no fallback link, and no support, privacy or terms links.
- Emails sent today cover codes, password reset, bookings, venue approval and organizer applications. Welcome, suspension, subscription, event, feedback and tag emails don't exist.
- Many are sent while the person waits instead of in the background.
- The domain has SPF and DMARC records. DMARC is set to strict matching, which can fail with the backup provider. DKIM must be checked in each provider's account.

## Phases

Each phase ends with tests, a report and your approval. Phases marked with a decision can't start until it is answered.

### Phase 1. Security fix and rankings (decisions 2 and 3)

1. Block Admins from changing, resetting, suspending or deleting System Admins, on the server and in the page. Limit what Admins can do to other Admins.
2. Add a "minimum matches" setting of 2, separate from the existing speed setting.
3. First match: record it in the history with a change of 0, and count the win or loss. From the second match on, use the current formula. The rule applies per player, so an experienced opponent's rating still moves.
4. Show 0 matches as unranked and 1 as provisional, off the official list, on every board, the older list and the offline copy.
5. Fix voiding so wins and losses come from the match result, not from the rating change.
6. Add result, eligibility status and reason to the rating history.
7. Update the ranking and player pages with "1 of 2 matches completed".
8. Add a read-only command that lists who would be affected in existing data. **It changes nothing.** Any recalculation needs separate approval.

**Database:** new columns on `rating_rules`, `match_rating_changes` and `open_play_sessions`.
**Main files:** `MatchEngine`, `CompetitionView`, `RatingRules`, `MatchLifecycleManager`, `AdminUserController`, `RankingsPage`, `PlayerStatsPage`, `SessionForm`.

### Phase 2. Community feed (decisions 1 and 6)

1. Only Admin and SysAdmin can create, edit, publish or delete posts. Everyone signed in can react, comment and share.
2. Add title, post type, draft, schedule, expiry, pin, priority, button and sponsored label.
3. Tag players, owners and organizers with a search that shows only name, role, photo and club. Private profiles are left out.
4. Notify tagged people once, only after the post is live. People tagged later get theirs on save.
5. Add Love, Celebrate and Support next to Like, and a share count.

**Database:** new columns on `feed_posts`, new `feed_post_tags` and `feed_shares`.
**Main files:** `FeedAccess`, `FeedController`, `AdminFeedController`, `FeedService`, `packages/features/src/feed`.

### Phase 3. User management (decisions 4 and 6)

1. Three tabs: Players, Owners and Staff, Organizers. Admin accounts stay in their own list.
2. Search, filter, sort and split into pages on the server.
3. Owners show their venues, staff, and each venue's plan, trial, days left and payments. Staff appear under their owner.
4. Detail pages with matches, ratings, bookings, events, payments and audit history.
5. Store "last active", updated at most every few minutes per person.

**Database:** `users.last_active_at` and indexes.
**Main files:** `AdminUserController`, `AdminView`, `UsersPages`.

### Phase 4. Private feedback (decision 6)

1. A feedback form for players, owners, staff and organizers, with an optional rating and screenshot.
2. People see the status of their own feedback, never private notes.
3. An admin inbox with totals, search, filters, priority, assignment, notes and status history.
4. Screenshots are stored privately and opened only through a permission check. Feedback is never saved by the app's offline cache.

**Database:** new `feedback`, `feedback_attachments`, `feedback_notes` and `feedback_status_changes`.

### Phase 5. Branding (decision 5)

1. Repair the icon script and make every size from one source, including 96×96 and the padded versions.
2. Replace the paddle logo in emails, the System Admin panel, API docs and backend tab.
3. Refresh installed apps through the existing "Update now" message, keeping offline work.
4. Write Google Search Console steps. Google decides when its results change.

### Phase 6. Email

1. Update the shared template: new logo, plain-text version, fallback link, support, privacy and terms links.
2. Add emails for events that exist: welcome, suspension, subscription, registration, assignment, schedule change, cancellation, result, tag and feedback.
3. Add reminders for bookings, events, trials and renewals, each sent once.
4. Send emails in the background, after the work is saved. Respect preferences, and add unsubscribe to promotional emails.

The privacy and terms links depend on the final legal text, which is still a draft.

### Phase 7. Security, speed and layout

Check the changed pages for access control, slow queries, phone widths from 320 to 430 pixels, tablets, desktops and offline behavior.

### Phase 8. Final testing

Run everything in section 8 of the brief on SQLite and MySQL 8.4, then write the final documents and release report.

## API changes

- New fields are optional, so older installed apps keep working.
- The user list gains pages and filters. The current reply without them stays until the admin app has moved over.
- Players, venues, clubs and organizers get a 403 reply when they try to post.
- New addresses: feedback, tag search, share count and per-tab user lists.

## Database safety

- Only additions: new tables and columns, no deletions or renames.
- Every change can be rolled back and is tested on MySQL 8.4 with made-up data first.
- Rolling back removes the data stored in the new tables, such as feedback and tags.
- No `migrate:fresh` or `db:wipe`, and no rating recalculation without approval.

## Tests

- **Today:** 1,207 backend tests, 1,206 pass and 1 is skipped, on SQLite and MySQL. 311 frontend tests pass.
- Each phase adds tests for its rules, permissions and repeated requests, then runs the full suite.
- Ranking changes are also tested with requests sent at the same moment on MySQL.

## Limits

- The local database has 5 accounts, all admins or without a role, and no matches. How many real players the ranking change affects can only be seen by running the read-only command on a copy of production.
- Real email apps, DKIM settings and Google's search results can't be checked from here.
- The live server's code wasn't inspected.

---

# Phase 1 report: security fix and rankings

December 23, 2026. **Status: complete, pending your review.** Nothing is committed or deployed.

## What changed

### System Admin accounts are protected

- An Admin can still view a System Admin's account, but changing, resetting, suspending, reactivating or deleting it now fails with 403: "Only a System Admin can change a System Admin's account."
- An Admin can no longer change another admin's email. Doing so was the way to take over an account through a password reset. Admins can still change their own email and other admins' names.
- The admin app already hid System Admin accounts. The server now enforces it too.

### The two-match ranking rule

| Rated matches in a format | Status | Rating moves? | On the official board? |
|---|---|---|---|
| 0 | Unranked | No | Not listed |
| 1 | Provisional | No. The match counts, with a change of 0 | Listed under "Not ranked yet" |
| 2 | Ranked | Yes, from this match | Yes |
| 3 or more | Ranked | Yes | Yes |

- Singles and doubles count separately. Casual matches never count.
- The rule applies per player. A newcomer's first match still moves an established opponent's rating.
- The minimum is a new admin setting, "Matches to be ranked", 2 by default. The older "Provisional matches" setting now controls only how long new players' ratings move faster, and keeps its value of 5.
- Every board uses the rule: barangay, city, province, country and global. The older public list and the offline copy do too. Boards count only the format's rated matches. Before, they counted all matches.
- Each history entry now records the result, whether it moved the rating, the reason (rated, first match, voided or corrected), and which entry a reversal undoes.

### Ranked open play

- Hosts get a "Counts toward rankings" switch on the session form, off by default. Existing sessions stay unranked.
- A ranked match is rated when the host records the result. Recording the same result again changes nothing. Walkovers are never rated.
- A result scored by hand, without the live scorer, is rated too.
- **Corrections:** when a host changes the winner, the system undoes that match's rating changes and rates it again. It uses the ratings the players had before that match, and later matches keep their own changes. Every step is added to the history, and nothing is edited in place.
- The setting can't be changed once a session has a result.

### Bugs fixed

| Bug | Effect before |
|---|---|
| Voiding a match whose rating change was 0 left the win in the player's record | Wrong win and loss counts. This would have happened on every voided first match |
| Voiding a casual match took a rated match off the player's count | Players could lose ranked status from a friendly game |
| The offline ranking copy always showed 0 wins and 0 losses | It read fields that don't exist |
| A rated open play result could never be corrected | Ratings could drift from the recorded winner |

### Screens

- **Player page:** a status badge (Unranked, Provisional or Ranked), the win rate, and "Ranking eligibility: 1 of 2 matches completed" with a progress bar. The history table shows each entry's result, change and reason.
- **Rankings page:** it already separated ranked and provisional players. It now gets correct lists.
- **Admin rating rules:** a new "Matches to be ranked" field. "Provisional matches" is renamed "Matches at the faster K-factor".
- **Session form:** the "Counts toward rankings" switch.

## Existing ratings: report only

Nothing already stored was recalculated. Run this read-only report on a copy of production:

```
php artisan rankings:eligibility-report --csv=ranking-report.csv
```

It lists each player's status under the rule and how far their first rated match moved their rating. It also shows the rating they would have if every rated match were replayed under the rule, and flags hand-set ratings and miscounted matches. **Recalculating real ratings needs your separate approval.**

## Files

**Backend, changed:** `AdminUserController`, `AdminRatingController`, `Public\RankingController`, `OpenPlaySessionController`, `Store/UpdateOpenPlaySessionRequest`, `MatchEngine`, `CompetitionView`, `MatchView`, `Contract`, `RatingRules`, `MatchLifecycleManager`, `SyncBootstrapService`, models `MatchRatingChange`, `OpenPlaySession`, `PlayerStatistic`, `RatingRule`.
**Backend, new:** `RankingEligibilityReportCommand`, migration `2026_12_23_130000_add_ranking_eligibility_columns`, tests `RankingEligibilityTest` and `OpenPlay/RankedOpenPlayTest`.
**Backend tests updated:** `DeletionAndAdminAccountTest` (new cases), `GeographicRankingsTest` (sample players now have format match counts).
**Frontend:** `packages/api` (ranking, match, admin and open play types and schemas, `rating.ts`, offline session queue), `SessionForm`, `PlayerStatsPage`, admin `CompetitionPage`, mocks, and three portal tests that encoded the old rule.

## Database

One migration, additions only:

- `rating_rules.minimum_matches`, default 2.
- `match_rating_changes`: `revision`, `result`, `eligible`, `reason`, `reversal_of_id`. The unique key gains `revision`, so a corrected result can be rated again.
- `open_play_sessions.is_ranked`, default false.

Tested on MySQL 8.4.13: migrate, roll back with history rows present, and migrate again. **Rolling back deletes the history rows of corrected results** and the new columns' values. Ratings aren't changed.

## API

All new fields are optional, so older installed apps keep working.

- Ratings and board entries: `status`, `minimum_matches`.
- History points: `match_id`, `change`, `kind`, `result`, `reason`.
- Match rating rows: `kind`, `reason`.
- Sessions: `is_ranked` (read and write).
- Rating rules: `minimum_matches` (optional on save).
- Admin changes to a System Admin account: 403.

## Tests

| Check | Result |
|---|---|
| Backend tests, SQLite | 1,231 of 1,232 passed, 0 failed, 1 skipped (was 1,206 of 1,207) |
| Backend tests, MySQL 8.4.13 | 1,231 of 1,232 passed, 0 failed, 1 skipped |
| New backend tests | 13 ranking-rule, 7 ranked open play, 5 System Admin protection |
| Migration on MySQL | Migrate, roll back with history rows, migrate again: passed |
| Frontend tests | All pass, including updated rating tests |
| Type check, lint, 4 builds | Pass. Lint: 0 errors, the same 6 warnings as before |

A temporary test showed the account takeover before the fix. The new tests now block it.

## Known limits

- A corrected result doesn't replay later matches. They keep the changes they had.
- A rated **tournament** winner still can't be corrected. That's unchanged from before.
- Changing the minimum later changes who is ranked straight away, but not past rating changes.
- Offline-created sessions send the ranking setting when they sync. If the device's app is older, they arrive unranked.
- The leaderboard still loads every player to build a board. Speed work is Phase 7.

## Next

Phase 2, community feed, after your review.

---

# Phase 2 report: community feed

December 23, 2026. **Status: complete.** Nothing is committed or deployed.

## What changed

### Who can do what

| Action | Admin | System Admin | Owner, staff, organizer, player |
|---|---|---|---|
| Write, edit, publish, schedule, archive, delete posts | Yes | Yes | No (403) |
| Tag people | Yes | Yes | No |
| React, comment, share | Yes | Yes | Yes |
| Edit and delete own comments | Yes | Yes | Yes |
| Hide comments, restrict people | Yes | Yes | No |

The server enforces all of this, not just the screens. Every post is published as CourtFlex, and administrators' comments carry a CourtFlex badge.

### Posts

- **New fields:** title, a button with its own label and link, Sponsored label, pin with a priority from 0 to 100, and an end time.
- **Four new post types:** Announcement, Advertisement, System advisory and Featured club. The older types stay.
- **States:** draft, scheduled, live, ended, archived and hidden. Only live posts reach readers. Drafts, scheduled, ended and archived posts are visible to administrators only.
- **Pinned posts** lead the first page, by priority, and never repeat on later pages.
- **Button links** must be full https links or CourtFlex pages, so `javascript:` and plain `http:` links are refused.
- **Edits and deletions** are recorded in the audit log.

### Tagging

- Administrators search people by name. Results show only name, role, photo, and venue or club: no email, phone or location.
- Players, venue owners and organizers can be tagged. Private profiles, administrators and suspended accounts can't. A post can tag up to 20 people.
- Tagged people appear on the post. A name links to the person's venue page or public profile when they have one.
- Each person gets one notice, "You were mentioned in a CourtFlex post", and only once the post is live. Saving again never sends it twice, and people added later get their own notice.
- A scheduled post's notices go out when it goes live, through a new every-minute task, `feed:notify-tags`. Notices are sent after the post is saved, and respect each person's in-app setting.

### Reactions and sharing

- Like, Love, Celebrate and Support. One reaction per person, which can be changed or removed without counting twice. Counts update on screen straight away.
- Sharing uses the phone's share menu or copies the link. The first share from each signed-in account is counted; later ones aren't.
- A members-only post opened from a shared link asks the visitor to sign in.

### Screens

- **Player and organizer feed:** the write button shows only to administrators. Posts show the title, Pinned and Sponsored labels, the button, tagged people, a reaction picker and the share count.
- **Admin, Community feed:** opens on Posts, with **New post**, filters for Live, Scheduled, Drafts, Ended, Archived and Hidden, and Edit, Archive and Restore on each post. The editor covers every field, tag search included.
- **Admin app for System Admins:** the menu and pages are ready to show them the community feed and system pages only. This depends on the decision below.

## Decision needed

**System Admins can't sign in to the admin app.** The shared sign-in refuses them on purpose: they use the separate System Admin panel, and the code comment says this keeps their sessions isolated. Decision 6 assumed they could use the admin app. The server already lets them manage the feed. Options:

1. **Let System Admins sign in to the admin app.** The pages are ready. This removes the deliberate isolation.
2. **Keep the isolation.** A person who runs the feed uses an account that also has the Admin role. Nothing changes.
3. **Build the feed screens into the System Admin panel.** This means a second copy of the feed screens.

**Decided December 24, 2026: option 2.** System Admins stay separate. The sign-in block is unchanged. Whoever runs the feed uses an account with the Admin role. The admin app's System Admin menu and landing page stay in place but are only reached by accounts that are both Admin and System Admin.

## Files

**Backend, changed:** `FeedController`, `AdminFeedController`, `AuthorizesPlatformAdmin`, `FeedService`, `FeedView`, `FeedAccess`, `FeedPost`, `FeedPostFactory`, `routes/api/v1/admin.php`, `routes/api/v1/compat.php`, `routes/console.php`, `config/data-model-docs.php`.
**Backend, new:** `FeedPostTag`, `FeedShare`, `NotifyFeedTagsCommand`, migration `2026_12_23_140000_extend_community_feed_for_platform_posts`, test `CommunityFeedPublishingTest` (16 tests).
**Backend tests rewritten:** `CommunityFeedTest`. The tests about posting as a venue, club or player now check that those accounts are refused. The rest check the same things as an administrator: photos, spam, speed limits, event links and verified email. The moderation tests that relied on a player's own post now use comments. No test file was deleted.
**Frontend:** `packages/api/src/feed.ts` and `admin-hooks.ts`, the feed feature package (`PostCard`, `CommunityFeed`, `PostComments`, `feed-rules`, `feed-context`, `NotificationInbox`), and in the admin app `CommunityFeedPage`, the new `FeedPostEditor`, `router`, `guards`, `AdminLayout` and `shared/time` (the Manila time helpers moved there from `AdvertisementsPage`).

## Database

One migration, additions only:

- `feed_posts`: `title`, `cta_label`, `cta_url`, `is_sponsored`, `is_pinned`, `priority`, `expires_at`, `shares_count`, and an index on status, pin and priority.
- New tables `feed_post_tags` and `feed_shares`, with one row per person per post.

Tested on MySQL 8.4: migrate, roll back with rows present, and migrate again. **Rolling back deletes every tag and share**, and each post's title, button, pin and end time. Posts themselves stay.

The feed tables were never released, so no production data is affected.

## API

- `POST /feed` and `PATCH /feed/{id}`: administrators only. They take `title`, `status`, `publish_at`, `expires_at`, `is_pinned`, `priority`, `is_sponsored`, `cta_label`, `cta_url` and `tags`.
- New `GET /feed/people?q=`, administrators only.
- New `POST /feed/{id}/shares`.
- `PUT /feed/{id}/reaction` takes a `type` of like, love, celebrate or support.
- Posts gain `title`, `display_status`, `expires_at`, `cta`, `is_sponsored`, `is_pinned`, `priority`, `tags`, `reaction_counts` and `shares_count`. Comment authors gain `is_official`.
- `/admin/feed/*` now also admits System Admins, and its post list has the new filters.
- The app reads an unknown post type as Community, so a newer server can't break an older installed app.

## Tests

| Check | Result |
|---|---|
| Backend, SQLite | 1,241 passed, 1 failed, 1 skipped out of 1,243. The failure was the data model docs check: the two new tables weren't listed. They are now, and that test passes |
| Feed and ranking tests on MySQL 8.4 | 65 of 65 passed |
| Frontend tests | 314 passed: 36 in the shared API package (2 new), 266 portal, 12 player |
| Type check, lint, builds | Pass. Lint: 0 errors, the same 6 warnings |
| In a browser | Admin writes a tagged, pinned post with a button. A player sees it first, can't write, reacts with Love and gets the tag notice. Draft saved, post archived. No sideways scrolling at 390 or 1280 pixels wide |

## Known limits

- Photos can be added only when a post is created, not while editing.
- Emails for tags come in Phase 6. Today it's an in-app notice.
- Shares from visitors who aren't signed in aren't counted.
- There are no usernames to search by. Tag search uses names.

## Next

Phase 3, user management, after your review. Decision 6 now means the user and feedback pages are for Admins only, with no System Admin access in the admin app.

---

# Phase 3 report: user management

December 24, 2026. **Status: complete.** Nothing is committed or deployed.

## What changed

### Users page: four tabs

| Tab | Shows | Filters |
|---|---|---|
| **Players** | Photo, name, email, mobile, place, account and email status, singles and doubles rating with ranking status and record, joined date, last active | Place (barangay or city), club |
| **Owners and staff** | Each owner's venues, with plan, status, trial end, days left and amount due. Courts and staff counts. A **Venues and staff** button opens the owner's staff, with role, venue, status and last active | Venue, plan, subscription status |
| **Organizers** | Organization, open play and tournaments running now, and "No subscription" | Organization |
| **All accounts** | The earlier single list, unchanged, for accounts that fit no tab | As before |

- **Every tab** has search by name, email or mobile, filters for account status, email confirmed and joined between two dates, sorting by name, newest, oldest or last active, and pages of 20.
- **On the server:** search, filters, sorting and pages all run in the database, so the list never loads every account. A page of owners costs the same number of queries however many venues and staff it holds, and a test enforces this.
- **Grouping:** admin accounts are on none of the tabs. Staff appear only under their owner, never as owners themselves.
- **Shareable views:** filters are kept in the page address, so a filtered list can be bookmarked or shared.

### Account page

New sections, shown when they apply:

- **Account activity:** joined, email confirmed, last active.
- **Player:** ranking per format, rating history, recent matches, bookings, open play and tournaments.
- **Owner, for each venue:** plan and status, start and end dates, how it renews (by invoice), amount due, the plan's limits and features, the last 12 invoices with references, and the venue's staff.
- **Staff:** where they work, their owner, their role there and any extra permissions.
- **Organizer:** organization, events run and running, upcoming events, open play and tournament history, and "No subscription".
- **Confirm email address:** a new action for accounts that haven't confirmed. It needs a reason, which is written to the audit log. System Admin accounts are protected, as in Phase 1.

### Last active

A new `users.last_active_at` column. Every signed-in request updates it at most once every 5 minutes per person, and a failure there never breaks the request. Accounts show "Not since tracking began" until they're next used.

### Bug fixed along the way

**Venue and organizer money reports dropped payments between midnight and 8 a.m. Manila time.** The report's days are Manila days, but their start and end times were sent to the database without converting them to UTC, the time it stores. Today's payments were missing in those hours, and some of yesterday's were counted on the wrong day. The full test run caught it, because 4 payment tests fail only during those hours. It's fixed, and a new test pinned to 00:30 Manila time fails without the fix and passes with it.

## Not done

- **Usernames:** there are none to search by.
- **Organizer subscriptions:** shown as "No subscription", as decided.
- **Sign-in history:** "Last active" is the only activity date. Each person's audit history stays as it was.
- **Plan filter:** it takes the plan's code, such as `starter`, rather than a list to choose from.

## Files

**Backend, new:** `Support/Compat/UserDirectory.php`, `Support/Compat/AccountHistory.php`, `Http/Middleware/RecordLastActive.php`, migration `2026_12_24_090000_add_last_active_at_to_users`, test `AdminUserDirectoryTest` (13 tests).
**Backend, changed:** `AdminUserController` (tabs, detail sections, confirm email), `routes/api/v1/admin.php`, `bootstrap/app.php`, `User` model, `OrganizerLedgerView` (the time zone fix), `PaymentsListTest` (one new test).
**Frontend, new:** `packages/api/src/admin-directory.ts`, admin `modules/users/UserDirectory.tsx` and `UserActivity.tsx`.
**Frontend, changed:** `admin-users.ts`, `admin-user-schemas.ts`, `index.ts`, admin `UsersPages.tsx`.

## Database

One migration, additions only: `users.last_active_at`, an index on it, and an index on `users.created_at`. Rolling back loses the last-active dates. Tested on MySQL 8.4: migrate, roll back, migrate again.

## API

- `GET /admin/users?tab=players|owners|organizers`, with `q`, `status`, `verified`, `registered_from`, `registered_to`, `location`, `club`, `plan`, `subscription_status`, `sort` and `page`. It returns 20 rows and `meta` with `page`, `pages` and `total`.
- `GET /admin/users` without `tab` still returns the old list, for older admin apps.
- `GET /admin/users/{id}` gains `activity`, which older apps ignore.
- New `POST /admin/users/{id}/verify`, which needs a `reason`.

## Tests

| Check | Result |
|---|---|
| Backend, SQLite | 1,251 passed, 4 failed, 1 skipped out of 1,256. The 4 were the time zone bug above. After the fix, those test files pass, 29 of 29 |
| User, payment and account tests on MySQL 8.4 | 59 of 59 passed |
| Frontend tests | 314 passed |
| Type check, lint, 4 builds | Pass. Lint: 0 errors, the same 6 warnings |
| In a browser, at 1280 and 390 pixels wide | All four tabs load, search narrows the list, owners open to their staff, owner and player pages show their sections, and nothing scrolls sideways |

## Next

Phase 4, private feedback, after your review.

---

# Phase 4 report: private feedback

December 24, 2026. **Status: complete.** Nothing is committed or deployed.

## What changed

### Sending feedback

- A **Feedback** page in the player menu, the organizer area and the venue portal.
- It asks for a category from the twelve in the brief, a subject and details. A 1 to 5 star rating and up to 3 screenshots (JPG, PNG or WebP, 5 MB each) are optional.
- **Who can send:** players, owners, staff and organizers. Admins and visitors can't. The venue portal sends as owner or staff, by the person's role at that venue, and the organizer area sends as organizer. Someone with several roles picks one.
- **Recorded with each item:** who sent it, as which role, the page they came from, whether they used the installed app or a browser, and the app version.
- **Rate limit:** 5 an hour and 15 a day per person.
- Below the form, each person sees their own feedback and where it stands: Received, Under review, In progress, Resolved or Closed, with dates. They never see notes, priority, the assignee, or which Admin did what.

### Privacy

- Screenshots are redrawn without camera data and stored on the **private disk**. They have no public address and open only through the API, for the sender or an Admin. The reply tells browsers and proxies not to store them.
- Feedback is never kept on the device: the app doesn't cache it, and the service worker never caches `/api`.
- Feedback isn't in any public API. Someone asking for another person's feedback gets a "not available" reply.

### Admin inbox

- **Totals:** open items, by status, average rating, and by category. Each total is clickable to filter the list.
- **Filters:** search across subject, details and the sender's name or email, plus status, category, priority, role, rating, assignment (to me or nobody), archive and date range. Results come in pages of 20.
- **Detail page:** the message, screenshots, sender and their role, the page, app and version, private notes, and a full history of who changed what.
- **Handling:** status, priority, assign to an Admin, and archive. Every change goes into the audit log, and archived items leave the inbox and the totals.

### Notices

- **The sender** gets "We received your feedback" when they send it, and "Your feedback was resolved" once when it's resolved.
- **Admins** get "New feedback". To avoid a flood, an Admin who already has an unread one from the last 10 minutes isn't sent another.
- All notices go out only after the change is saved, and each is sent once.

## Not done

- **App version:** no version is stamped into the builds yet. The form sends `VITE_APP_VERSION` when it's set at build time and nothing otherwise. Setting that variable in the release builds fills it in.
- **Emails:** sending and resolving feedback don't email yet. That's Phase 6.
- **Replies:** Admins can't reply in the app. The sender sees status changes only.
- **Rollback:** rolling back the migration deletes all feedback, but the screenshot files stay on disk.

## Files

**Backend, new:** models `Feedback`, `FeedbackAttachment`, `FeedbackNote` and `FeedbackStatusChange`, `FeedbackFactory`, `FeedbackService`, `FeedbackView`, `FeedbackController`, `AdminFeedbackController`, migration `2026_12_24_100000_create_feedback_tables`, test `FeedbackTest` (12 tests).
**Backend, changed:** `FeedImageStore` (can save to another folder and disk), `FeedService` (passes only the photo fields it stores), `routes/api/v1/compat.php`, `routes/api/v1/admin.php`, `AppServiceProvider` (the `feedback` rate limit), `config/data-model-docs.php`.
**Frontend, new:** `packages/api/src/feedback.ts`, `packages/features/src/feedback/FeedbackCenter.tsx`, player `pages/FeedbackPage.tsx`, portal `modules/feedback/FeedbackPage.tsx`, admin `modules/feedback/FeedbackPages.tsx`.
**Frontend, changed:** the app routers and menus (player, organizer, portal, admin), and the package exports.

## Database

One migration with four new tables: `feedback`, `feedback_attachments`, `feedback_notes` and `feedback_status_changes`. Feedback stays when the sender's account closes. Tested on MySQL 8.4: migrate, roll back, migrate again.

## API

- `GET /feedback` (the person's own, with the roles they can send as).
- `POST /feedback`.
- `GET /feedback/{id}` (own only).
- `GET /feedback/attachments/{id}` (sender or Admin).
- `GET /admin/feedback`, `/admin/feedback/summary`, `/admin/feedback/assignees` and `/admin/feedback/{id}`.
- `PATCH /admin/feedback/{id}`.
- `POST /admin/feedback/{id}/notes`.

## Tests

| Check | Result |
|---|---|
| Backend, SQLite | 1,268 of 1,269 passed, 1 skipped |
| Feedback tests on MySQL 8.4 | 12 of 12 passed |
| Frontend tests | 314 passed |
| Type check, lint, 4 builds | Pass. Lint: 0 errors, the same 6 warnings |
| In a browser | A player sends feedback with a screenshot and rating, and an owner sends from the portal. The Admin sees the totals, opens the screenshot, adds a note and resolves it. The player then sees Resolved without the note. Nothing scrolls sideways at 390 pixels |

## Next

Phase 5, branding, after your review.

---

# Phase 5 report: branding

December 24, 2026. **Status: complete.** Nothing is committed or deployed.

## Official sources

| Use | File |
|---|---|
| The mark: icons and favicons | `logo/courtflexnew/courtflex-app-icon.webp` |
| Wordmark for dark backgrounds | `packages/ui/src/assets/courtflex-logo.png` |
| Wordmark for light backgrounds | `packages/ui/src/assets/courtflex-logo-light.png` |

Everything else is generated from these by `python scripts/generate-app-icons.py`. The script now reads the official files; before, it pointed at two files that no longer exist. It no longer rewrites the wordmarks or the share card unless asked, with `--wordmarks` or `--og`, because those steps were written for the old paddle logo.

`logo/logo.png`, `logo/icon/app_icon.png` and `logo/icon/flexy.png` are earlier designs. Nothing uses them; they're kept as an archive.

## What changed

| Where | Before | Now |
|---|---|---|
| Backend tab icon (`public/favicon.ico`) | Old paddle logo | Green ball mark |
| Email logo | Old paddle wordmark at 154×46 | Green ball wordmark at 200×35, sized to match its shape |
| System Admin panel, API, data model and workflow docs | Old paddle wordmark, also used, squashed, as the tab and home-screen icon | The square mark in the logo slot and tab, and a proper 180×180 home-screen icon. The mark reads well in both themes |
| `public/images/courtflex_logo.svg` | Old teal paddle logo, used nowhere | Removed (still in git history) |
| Favicons, all three apps | `favicon.png` declared 64×64; the admin and portal files were 512×512 | One 96×96 `favicon.png` (a multiple of 48, as Google asks), plus `favicon.ico` with 16, 32 and 48 |
| Installed-app icons | Mark at 76% of a maskable icon, so a round launcher could clip it | Mark at 62%, inside the 80% safe circle. Regular icons at 80% |
| Favicon tags in all three apps and the prerendered pages | `?v=6` and `?v=7` | `?v=8`, so browsers fetch the new files |
| App name fallback | "Laravel" | "CourtFlex" in `config/app.php` and `.env.example` |

**Unchanged:** the manifest (name, short name, theme `#0f172a`, background, a stable `id` of `/`). Its icon links already carry a content hash, so new icons get new addresses.

## Check before release

- **Your local `.env` sets `APP_NAME=Laravel`.** Local System Admin pages and emails show "Laravel" until you change it to `CourtFlex`. The Docker production template already says `CourtFlex`; check the production server's `.env` too, because emails use this as the sender name.
- **Live icon:** the live site's install icon is still the old neon one, while the code already has the new ones. Deploying fixes it.

## Installed apps

- **"Update now":** after the next deploy, the existing message offers to load the new version. Saved sign-ins and unsent offline work stay, because the update replaces only the app's files.
- **Android (Chrome):** installed apps pick up new icons by themselves within a few days of the deploy, when Chrome next checks the manifest.
- **iPhone and iPad:** the home-screen icon doesn't change by itself. People who want the new icon remove CourtFlex from the home screen and add it again from Safari: Share, then Add to Home Screen. Sign-in stays, because it's held by the website.
- **Desktop (Chrome or Edge):** usually updates within a day or two. Otherwise, uninstall from the app's menu and install again from the site.

The app can't reinstall itself or force a new icon. Browsers don't allow it.

## Google Search

**Already in place:**

- The homepage links `/favicon.ico` (16, 32 and 48 px) and `/favicon.png` (96 px).
- Both are square, publicly reachable and return 200.
- `robots.txt` allows everything except private areas, and doesn't block Googlebot or Googlebot-Image.
- The homepage has a canonical address of `https://courtflex.online/` and is in the sitemap.

**After deploying:**

1. In Google Search Console, open the `courtflex.online` property, adding and verifying it by DNS if it isn't there yet.
2. Use **URL Inspection** on `https://courtflex.online/`, then **Request indexing**.
3. Also inspect `https://courtflex.online/favicon.ico`. It should say the page can be fetched.
4. Google updates the icon in results on its own schedule, usually days to a few weeks. There's no way to make it immediate.

## Files

**Frontend:** `scripts/generate-app-icons.py`, regenerated icons and favicons in `apps/player/public/icons`, the favicons in `apps/{player,admin,portal}/public`, `packages/ui/src/assets/courtflex-ball.png`, the three `index.html` files, and a comment in `apps/player/vite.config.ts`.
**Backend:** `public/favicon.ico`, new `public/favicon.png`, `public/images/courtflex_logo.png`, `public/brand/courtflex-logo-email.png`, new `public/brand/apple-touch-icon.png`, `resources/views/mail/transactional.blade.php` (logo size), the home-screen icon tag in the API, data model and workflow docs views, `config/app.php`, `.env.example`, and the removed SVG.

## Tests

| Check | Result |
|---|---|
| Built manifest | All 10 icons exist at the sizes they claim, each with its own hash |
| Favicon tags | Correct in `index.html` and the prerendered pages; the service worker precaches them |
| Backend page and email tests | 122 of 122 passed |
| Frontend tests, lint, 4 builds | Pass |
| In a browser, light and dark | The System Admin sign-in shows the new mark, and its tab icon loads |

**Not checked from here:** how the icon looks in real email apps, on real phones and in Google results.

## Next

Phase 6, emails, after your review.

---

# Phase 6 report: emails

December 24, 2026. **Status: complete.** Nothing is committed or deployed.

## What changed

### One layout for every email

- New green ball wordmark at the top. The "Night session" label is gone.
- A button, then **"If the button doesn't work, copy this link"** with the full address.
- **Footer:** support address, `courtflex.online`, Privacy policy and Terms and conditions.
- Every email now has a **plain-text version** as well as the HTML one.
- **Unsubscribe:** emails sent because of a notification setting end with "Stop emails like this" and carry the standard one-click unsubscribe header, so Gmail and others show their own unsubscribe button.
- **Checked in a browser:** at 390 and 1100 pixels wide nothing scrolls sideways, and with images blocked everything still reads, because the logo has alt text.

### Notices by email

- **The switch decides:** every in-app notice is also emailed when the person has email switched on for that kind of update. That covers all 45 existing notices: bookings, match results and umpire assignments, tournaments, clubs and open play, comments, mentions in posts and CourtFlex news. Email works even when the app notice is switched off.
- **Defaults are unchanged:** booking emails on, the rest off. People turn them on in the new **Notifications** settings page, under Profile & games in the player app, the organizer area and the venue portal. Before this, no screen let anyone change these settings.
- **Who gets them:** only active accounts with a confirmed email.
- **No duplicates:** a notice that already has its own email, the "paid" receipt for instance, isn't emailed twice.

### Emails that always arrive

| Email | Sent when |
|---|---|
| Welcome to CourtFlex | A player's account is ready with a confirmed email |
| Your password was changed | Any password change, from any screen |
| Your account is suspended (with the reason), and active again | An Admin suspends or reactivates the account. Sent even though the account is suspended |
| Renewal invoice ready | An invoice is issued |
| Payment received | An invoice is marked paid |
| Plan changed, Trial extended | The plan or the trial changes |
| Trial ends on a date | 3 days before a trial ends |
| Subscription expired | The nightly job expires it |
| We received your feedback, Your feedback was resolved | Phase 4 events |

Subscription emails go to every owner of the venue, with a matching notice in the app. They state plainly that CourtFlex never charges automatically.

### Reminders

A new hourly task, `notifications:send-reminders`, sends:

- **Court bookings, open play and tournaments:** a reminder between 2 and 24 hours before the start. These are notices, so they're emailed when the setting is on, as booking emails are by default.
- **Trials:** a reminder 3 days before a trial ends.

**Renewals** need no new task: the existing renewal invoice job runs 7 days ahead, and its invoice email serves as the reminder.

### Sent once, after saving

- **Once only:** every email is recorded by what it's about, in the new `email_dispatches` table. Retries, a second scheduler run, or saving the same record again never send it twice.
- **After saving:** emails wait until the database change commits, so a change that fails sends nothing.
- **Never blocking:** an email problem never stops the action that caused it.
- **Delivery:** the existing background job, retry with backoff, failover between providers, the delivery log and the protection against duplicate sends all stay as they were.

## Sender records (`courtflex.online`)

| Record | Status |
|---|---|
| DKIM | **Good.** Both providers publish signing keys on the domain: Mailtrap (`rwmt1`, `rwmt2`) and Mailjet. Mail signed this way passes DMARC |
| SPF | `include:_spf.mail.hostinger.com include:_spf.google.com include:spf.mailjet.com ~all`. **Mailtrap, the first provider, isn't listed.** Mail still passes on DKIM, but adding Mailtrap's include, from its dashboard, is safer |
| DMARC | `p=none` with strict matching (`adkim=s; aspf=s`) and reports to two addresses. Watch the reports for a few weeks, then move to `p=quarantine` |
| MX | Both Google and Hostinger receive mail for the domain. Make sure `support@courtflex.online` lands in the inbox you read |

## Not done

- **Email versions of the app notices:** they use the notice's own short wording in the shared layout; there's no separate template for each.
- **Welcome email:** players only. Owners and organizers already get their sign-up and approval emails.
- **Links in notice emails:** for venue staff and admins, the button opens the shared sign-in, which takes them to their own app. Players go straight to the page.
- **Email defaults:** match, tournament and club emails stay off until each person turns them on. That's a business choice: turning them on for everyone needs your decision.
- **Real email apps:** rendering in Gmail, Outlook and Apple Mail wasn't checked from here. Send a test from the admin email settings to see it.

## Files

**Backend, new:** `app/Services/Mail/MailNotifier.php`, `app/Services/Mail/AccountEmails.php`, `app/Observers/AccountEmailObserver.php`, `app/Http/Controllers/EmailUnsubscribeController.php`, `app/Console/Commands/SendRemindersCommand.php`, `resources/views/mail/transactional-text.blade.php`, `resources/views/mail/unsubscribed.blade.php`, migration `2026_12_24_110000_create_email_dispatches_table`, test `EmailNotificationsTest` (12 tests).
**Backend, changed:** `CourtFlexMail`, `transactional.blade.php`, `SendTransactionalEmailJob`, `EmailSettingsService::queue`, `NotificationService`, `FeedbackService`, `ProcessExpiredSubscriptionsCommand` (expires one subscription at a time, so each owner is told), `AppServiceProvider`, `routes/api/v1/compat.php`, `routes/console.php`, `config/data-model-docs.php`, and `ChatRegistrationTest`, which now expects the welcome email.
**Frontend:** new `packages/features/src/notifications/NotificationSettings.tsx`, and routes and menu items in the player app (`/me/notifications`, `/organizer/notifications`) and the portal (`notifications`).

## Database

One new table, `email_dispatches`. Rolling it back means an email already sent could be sent again. Tested on MySQL 8.4: migrate, roll back, migrate again.

## API

- New `GET` and `POST` `/api/v1/email/unsubscribe/{user}/{category}`, signed: GET shows a page, POST is the one-click unsubscribe.
- `PUT /notification-preferences` is unchanged, and now has a screen.

## Tests

| Check | Result |
|---|---|
| Backend, SQLite | 1,280 of 1,281 passed, 1 skipped |
| Email and feedback tests on MySQL 8.4 | 24 of 24 passed |
| Every test that fakes or counts mail | Passed after one expected change: sign-up without verification now sends the welcome email |
| Frontend tests, type check, lint, 4 builds | Pass |

## Next

Phase 7, security, speed and layout, after your review.

---

# Phase 7 report: security, speed and layout

December 24, 2026. **Status: complete.** Nothing is committed or deployed.

## Speed

I counted database queries on every page changed in Phases 1–6, with 10 players and then 50.

| Page | Before (10 → 50 players) | After |
|---|---|---|
| Ranking board, any area | 153 → 720 | about 20, flat |
| A player's stats page (8 boards) | 1,055 → 4,792 | 170, flat |
| Admin "All accounts" list | 133 → 643 | 9, flat |
| Admin player, owner and organizer tabs, feedback inbox, feed lists, tag search, user detail, community feed | Already flat | Unchanged |

**Causes:**
- The boards looked up each player's location five levels deep, one player at a time.
- The boards and the accounts list asked the database "is this person an Admin?" for each row, though that was already loaded.

Both now come from one lookup per page. The rules for who's listed and how people are shown are unchanged.

**Still slow at scale:** each board still reads every player into memory, and the stats page does that 8 times. This is fine for thousands of players. Past that, the boards should be stored and refreshed on a schedule rather than built per visit; that's a larger change for later.

## Bug found and fixed

The batch location lookup lost every place whose code is all digits, which every real PSGC code is. So in the Phase 3 **Admin users directory, the place column was blank for everyone** on real data. The test data used letter codes, so the tests didn't show it. A new test with real codes fails without the fix and passes with it.

## Security

- **Roles:** every new route needs sign-in and the right role, except public ranking and feed reads and the signed unsubscribe link. Admin screens need the Admin role, and the feed screens Admin or System Admin, as decided in Phase 2.
- **Ownership:** tests already cover feedback ownership (people see only their own, never Admin notes), screenshots (sender and Admins only, never cached), editing feed posts and tagging.
- **Uploads:** JPG, PNG or WebP only, 5 MB each and 6000 pixels at most, stored on the private disk.
- **Unescaped HTML:** emails escape everything. The only raw HTML in the apps is the legal page, which the server cleans with an allowlist when an Admin saves it.
- **Private fields:** every new response is built field by field. Passwords, tokens and two-factor secrets stay hidden on the model.

**Fixed: the unsubscribe link would have broken in production.** It signed the full address, including `https://` and the host. Behind nginx, and with `TRUSTED_PROXIES` unset, Laravel can see a different scheme, so every real link would have been refused with "403". Now only the path and its signature are signed. A link for one person still can't be changed to another person. A new test opens the link as nginx passes it on, and checks that pointing it at someone else is refused.

## Layout

I checked 15 screens at 320, 390, 768 and 1280 pixels: player, organizer, owner and Admin.

- **Overflow:** nothing scrolls sideways at any width.
- **Save button:** on the new Notifications page it clears the bottom menu at the end of the page.
- **Small tap targets:** the only items under 24 pixels are timestamps and names inside text, which the guidelines exempt, and the hidden radio buttons behind the rankings switch.

## Offline

- **Notifications page:** changes stay while offline. Save is disabled, with a note, and works once back online.
- **Feedback:** the typed message stays. Send is disabled until back online. The old wording, "sends when you're back online", promised a queue that doesn't exist; it now says to send it once online.
- **Feed:** stays readable offline.

## Tests

| Check | Result |
|---|---|
| Backend, SQLite | 1,282 of 1,283 passed, 1 skipped |
| Ranking, account and email tests on MySQL 8.4 | 113 of 113 passed |
| Frontend tests, type check, lint, 4 builds | Pass |

**New tests:** the place column with real codes (`AdminUserDirectoryTest`) and the unsubscribe link behind the proxy (`EmailNotificationsTest`).

## Files

- **Backend:** `CompetitionView::leaderboard`, `AdminView::userRow`, `GeoLocation::chains` (`replace` instead of `merge`), `MailNotifier::unsubscribeUrl`, `routes/api/v1/compat.php` (`signed:relative`), and the two test files above.
- **Frontend:** `NotificationSettings.tsx` (offline note) and `FeedbackCenter.tsx` (wording).

## Next

Phase 8, final QA and deliverables, after your review.

---

# Phase 8 report: final testing

December 24, 2026. **Status: complete.** Nothing is committed or deployed. The final deliverables are in [RELEASE_REPORT.md](RELEASE_REPORT.md).

## What was done

- **Checklist:** every item in section 8 of the brief is matched to the test that proves it (release report, section 3).
- **New tests where none existed:**
  - A match stopped by cancelling a ranked session never counts.
  - An expired sign-up code is refused even when typed correctly.
  - A password reset link stops working once it's too old or used.
- **Bug fixed:** closing an open play session with two or more matches crashed in development and tests, and cost an extra query per match in production. Found by the new cancelled-match test.
- **App update, in the browser:** a new release showed the update prompt. "Update now" switched to it, kept the sign-in and every row in all 17 offline tables, and the app opened offline afterwards.
- **Migration rehearsal on MySQL 8.4:** all 12 new migrations ran forward, back and forward again, with realistic data in 38 tables. That data was identical at every step.
- **Browser walk-through:** 72 pages for player, organizer, owner, desk staff, scorer and Admin. Every page rendered, with no crashes, server errors or sideways scrolling. Three older pages make a request the server refuses; they still work, and they're listed as follow-ups.
- **Generated docs:** the live API reference and data model pages list every new route, table and column.

## Tests

| Check | Result |
|---|---|
| Backend, SQLite | 1,285 of 1,286 passed, 1 skipped |
| Backend, MySQL 8.4, full suite | 1,285 of 1,286 passed, 1 skipped |
| Frontend tests, type check, lint, builds | Pass |

## Files

**Backend:**
- `app/Services/OpenPlay/SessionManager.php`.
- Tests: `tests/Feature/OpenPlay/RankedOpenPlayTest.php` and `tests/Feature/ProductionReadinessSecurityTest.php`.

**Docs:** `docs/RELEASE_REPORT.md`.
