# Open Play and Tournament release: deployment and rollback

Nothing here has been run against production. Each step on the live server needs your approval.

The general server guides still apply: `pickleball-booking-app/docs/DOCKER_VPS_DEPLOYMENT.md` and `DATABASE_BACKUP_RESTORE.md`. This page covers what is different for this release.

## 1. What must be true before you start

| Check | Why |
|---|---|
| All changes are committed and tagged in both repositories | Nothing from this work is committed yet. Without a tag there is no version to roll back to. |
| The current live version is tagged too | It is the rollback target. |
| The migrations have run on a **staging copy of the production database, on MySQL 8.4** | They have only run on SQLite. The MySQL statements were generated and read, not executed. This is the largest open risk. |
| Backend tests, frontend tests and all four builds pass on the tagged commit | |
| A backup exists **and has been restored somewhere to prove it works** | |

## 2. Migrations

**Eleven are waiting on the local database:** nine from this revamp and two from the offline work before it (`create_offline_event_holds_table`, `add_queue_report_to_sync_devices_table`). Production may be waiting for more. See which with:

```bash
php artisan migrate:status --pending
php artisan migrate --pretend
```

The nine from the Open Play and Tournament revamp, in order:

| Migration | Adds | Rolling back loses |
|---|---|---|
| `2026_12_28_100000_add_event_venues_and_court_requests` | Outside venues, court requests | Outside venue details. The venue stays optional, so the events remain. |
| `2026_12_28_140000_create_open_play_groups_table` | Skill groups | Groups and who was in them |
| `2026_12_28_160000_create_open_play_schedules_tables` | Schedules | Schedules. Matches and results stay. |
| `2026_12_28_180000_add_event_setup_to_open_play_sessions` | Covers, rules, co-hosts, repeats | All of these |
| `2026_12_28_190000_add_requests_guests_and_offers_to_open_play` | Requests, guests, offers, receipt files | Guest names, offers, links to receipts |
| `2026_12_29_090000_add_group_playoffs_and_court_holds` | Group playoffs, caps, paused courts | These settings |
| `2026_12_29_120000_add_divisions_and_court_rules_to_tournaments` | Divisions, court rules | Division settings and champions |
| `2026_12_30_120000_add_event_access_and_invites` and `2026_12_30_130000_create_event_discussions_and_reports` | Who can find an event, discussion, final reports | Invites, messages, reports. **Private and link-only events become public again.** |

They add tables and columns, and make a few existing columns optional. None deletes rows.

## 3. Settings

| Setting | Value | Note |
|---|---|---|
| `COURTFLEX_SYNC_ENABLED` | `true` | `true` in the example file. **Check the server's own `.env.docker`**, which isn't updated by a deploy. While it is off, the server refuses every offline change. |
| `COURTFLEX_SYNC_TRACKING_ENABLED` | `true` | Same |
| `COURTFLEX_BRACKETS_ENABLED` | `true` | Same |
| `VITE_OFFLINE_SYNC_ENABLED` | `true` | Read when the apps are built. The Docker build sets it to `true`; `.env` files are not copied into the image |
| `VITE_BRACKETS_ENABLED` | `true` | Same |
| `VITE_OFFLINE_FEATURES_OFF` | empty | Comma separated: `scoring`, `console`, `tournament`, `desk` |
| `DUPR_ENABLED` | `false` | Leave off until DUPR gives official access |
| `BROADCAST_CONNECTION` | `log` | Live screens refresh by asking the server every few seconds |

## 4. Deploying

**Do these in order.** With Docker, starting the containers runs the migrations by itself (the `migrate` service), so the backup must come first.

1. **Pick a quiet time** with no live session or tournament. Ask hosts who run offline to sync first. Admin → Offline sync lists devices that still hold unsent work.
2. **Back up the database**, copy the file off the server, and check that it opens.
3. **Back up uploaded files** (`storage/app`), which hold payment receipts and covers.
4. **Deploy the backend first.** The new backend was written to keep answering the old apps: addresses stay and new fields are extra. This wasn't tested with an old build. One known difference: signed-in people who aren't in a session no longer get its bracket on the session page, so the old app shows them an error there until step 6.
   - Docker: `git checkout <release tag>`, then `docker compose up -d --build`
   - Without Docker: `composer install --no-dev -o`, `php artisan migrate --force`, `php artisan optimize`, `php artisan queue:restart`
5. **Check the backend** (section 5) before going on.
6. **Build and deploy the four frontend apps.** The service worker file must not be cached; `deploy/nginx/default.conf` already does this. People see "A new version of CourtFlex is ready" and choose when to update. Unsent work is kept.
7. **Tell hosts** to press "Prepare for offline use" again. Older copies don't have the schedules.

### Releasing in stages
1. Turn on offline features one at a time: build with `VITE_OFFLINE_FEATURES_OFF=console,tournament,desk`, then shorten the list.
2. Ask one friendly host to run a small session with two skill groups before announcing the feature.
3. There is **no switch** that hides skill groups, schedules or divisions. Hosts who don't set them up get the ordinary session.

## 5. Checks after deploying

| Check | How |
|---|---|
| Migrations finished | `php artisan migrate:status --pending` lists nothing |
| Workers run | `php artisan queue:failed` is empty |
| Scheduled jobs run | `php artisan schedule:list` includes `open-play:release-spots` every minute |
| Old events open | An older session, tournament and ranking page still show their results |
| New event | Create an unlisted session at an outside venue, register, check in, record a result, end it, read the report |
| Payments | A test receipt can be seen by the host and not by another player |
| Update prompt | An app that was already open offers the new version |

### What to watch in the first week

| Watch | Where |
|---|---|
| Errors | Admin → Error logs |
| API failures | Web server log, answers of 500 and above |
| Offline sync | Admin → Offline sync: refused changes, open conflicts, silent devices |
| Matches not being made | Hosts reporting empty courts; the `match_result_audits` table shows each step |
| Workers | `php artisan queue:failed` |
| Repeated submissions | Offline sync conflicts, and `match_result_submissions` waiting for review |
| Database | MySQL slow query log. Watch `open_play_participants`, `tenant_users` and `player_statistics`. |

## 6. Rolling back

Start with the lightest step that fixes the problem.

1. **One offline feature misbehaves:** rebuild the apps with it in `VITE_OFFLINE_FEATURES_OFF`. Work already saved on devices still syncs.
2. **All offline work:** rebuild with `VITE_OFFLINE_SYNC_ENABLED=false`. Unsent work stays on the devices.
3. **The server must stop accepting offline changes:** set `COURTFLEX_SYNC_ENABLED=false` and rebuild the config cache. Devices keep their changes and try later.
4. **Frontend only:** deploy the previous build. See the note in section 4, step 4.
5. **Backend code:** deploy the previous tag and restart the workers. **Leave the new tables in place.** They don't disturb the old code by themselves.
   - The old code doesn't know about events without a venue, guests without an account, or private events. Before going back, cancel or finish events at outside venues, and unpublish private and link-only ones, **because the old version shows them to everyone**.
   - With Docker, starting the old version runs its `migrate` step, which finds nothing to do.
6. **Database, last resort:** `php artisan migrate:rollback --step=N` removes only the newest additions and loses what the table in section 2 lists. Take a new backup first. Restoring the backup from step 2 loses **everything** recorded since, including payments, so use it only if data is damaged.

Never run `migrate:fresh`, `migrate:refresh` or `db:wipe` on the live database.
