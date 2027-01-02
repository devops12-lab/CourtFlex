# Public addresses (A-07)

Built in batch 6, December 30, 2026. Not deployed. Access was always checked on every route, so numbers were not a way in. The change is for privacy (numbers reveal how many bookings or users exist) and readable links for search.

## Addresses now

| Record | Before | Now |
|---|---|---|
| Open play session | `/sessions/1` | `/sessions/friday-dinks-x7k9qp` |
| Court | `/courts/1` | `/courts/smash-courts-court-1-v4e9zm` |
| Booking | `/bookings/1` | `/bookings/bkg-` and 12 random characters |
| Match | `/matches/1` | `/matches/mtc-…` |
| Player | `/players/3` | `/players/usr-…` |
| Feed post | `/feed/18` | `/feed/pst-…` |
| Venue, community, tournament | name | No change |

- An address is made once and stays the same when the record is renamed, so shared links don't break.
- It is not a password. Every page checks access exactly as it does for the number.
- Players get a random code instead of their name, so an address never gives a name away.

## How it works

- **Database:** two migrations. One adds an empty, unique column to `courts`, `bookings`, `matches`, `users` and `feed_posts`; sessions already had one. The other fills them 500 records at a time through `php artisan addresses:fill`, which is safe to stop and repeat and doesn't change "last updated".
- **Backend:** every route for these records accepts the number or the name. Responses carry `public_path` beside `id`. Notifications, sharing, the sitemap and link previews use the name.
- **Apps:** they still use numbers for requests and offline work. `packages/api/src/page-addresses.ts` remembers which name belongs to which number, also on the device, and forgets it at sign-out.
- **Old links** keep working. The address changes to the name once the page has loaded. There is no server redirect, because that would tell a stranger that a private record exists.

## Still a number

- Bookings and courts inside the owner and staff portals. Staff links to a session or match open by number and then show the name.
- Admin pages, feedback, and `id` in API responses, which the apps and offline devices need.
- A record made offline, until it is sent.

## Later

Watch how often numbers are still used on public pages, and retire them there only when that is close to zero. Offline devices can hold numbers for weeks, so the sync routes keep accepting them.
