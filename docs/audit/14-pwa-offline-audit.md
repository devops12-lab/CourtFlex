# Offline and app updates

Offline scoring, queued changes, retries, conflicts and app updates were built and tested in [OFFLINE_FIRST_PLAN](../OFFLINE_FIRST_PLAN.md). This audit read the sync code and measured its effect on page loads; it did **not** repeat the disconnect, restart and reconnect test.

**A-04, fixed.** After every sync, all data was marked out of date, and the tab did it again when it heard its own "sync finished" message. So everything loaded three times.

Now a tab ignores its own message, and what gets refreshed depends on the sync:

| Sync | Refreshes |
|---|---|
| Sent or received something, or permissions changed | Everything |
| After a lost connection, or started by the person | Everything |
| Routine (page opened, tab opened, every 45 seconds) with nothing new | Only what was loaded more than 30 seconds ago |

The last row keeps screens as current as before. It also means an open page still reloads its data about every 45 seconds, as it always did.

**Checked in Chrome** on a temporary database: the front desk prepared a venue, went offline, saved a walk-in and its cash payment, reloaded the page, and reconnected. The server had one confirmed booking and one ₱500 payment, and the calendar updated by itself. Closing and reopening the browser, and a repeatedly failing connection, were not repeated in this run.

## After the portals were split (batch 4)

Each portal page is now its own file. A portal still opens every page offline, because it downloads the remaining pages one at a time, starting 2 seconds after it loads. "Prepare for offline use" downloads them too, and reports the event as incomplete if a page fails.

Checked in Chrome on a temporary copy:

| Situation | Result |
|---|---|
| 17 owner pages never opened before, each loaded without internet | All open |
| Internet lost before the other pages were downloaded | The page says it isn't saved on this device yet; the menu still works, and Try again works once online |
| Tab left open while an update removed a file | Reloads once and opens the requested page |
| File missing for good | One reload, then "This page didn't load" |
| Offline walk-in and cash payment | Both sent once after reconnecting |

Offline use needs the app's background worker, which installs during the first visit. Someone who loses the internet within the first seconds of a first visit can't reload, as before.

**Server rule to deploy with this.** `deploy/nginx/default.conf` sent the portal's web page in place of a missing portal file, and the offline cache could have kept it for 30 days. Missing files now answer 404, and the app refuses to store a web page as code. nginx isn't installed here, so run `nginx -t` on the server before reloading it.
