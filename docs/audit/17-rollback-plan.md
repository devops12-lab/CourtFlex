# Rollback

| Batch | How to undo |
|---|---|
| 1 to 5 | Redeploy the previous version. No database changes |
| 6, public addresses | Redeploy the previous version and leave the new columns; they are empty-safe and unused. Numbered links keep working, but links with names sent in the meantime stop opening until the new version is back. Don't undo the migrations: new addresses would be made next time, and shared links would break |

**Roll back when:** sign-in fails for any role, a booking or payment is recorded twice or lost, server errors stay above normal for 10 minutes, or queued offline work doesn't sync.

Prefer going back a version over restoring the database: a restore loses every booking and score made since the backup.
