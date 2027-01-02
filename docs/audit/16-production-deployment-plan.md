# Deployment

Nothing here has been run. Production deployment needs separate approval. The existing guides still apply: [RELEASE_REPORT, section 17](../RELEASE_REPORT.md) and [OPEN_PLAY_DEPLOYMENT](../OPEN_PLAY_DEPLOYMENT.md).

1. Back up the database and restore it somewhere else to prove it works.
2. Run migrations on a MySQL 8.4 copy. **Still outstanding** for the migrations added since December 24, including the two for public addresses.
3. All tests, type check, lint and builds pass.
4. Run the migrations **before** the new backend code takes requests: without the new columns it cannot save new bookings, accounts, courts, matches or posts. Afterwards run `php artisan addresses:fill` once more, for records the old code made in between.
5. Deploy the backend before the frontend. All batches keep old app versions working. `FRONTEND_URL` must be the public address, because the sitemap and link previews use it.
6. Deploy the frontend, and run `nginx -t` before reloading nginx. Installed apps update themselves and keep queued offline work.
7. Check without changing data: home, courts, a venue, a session, sign-in for each role, health page, error log, `/sitemap.xml`, a wrong address (404) and a shared link in Messenger.

Before go-live, confirm on the server: debug off, documentation pages off, trusted proxies set, scheduler and queue workers running, and backups arriving.
