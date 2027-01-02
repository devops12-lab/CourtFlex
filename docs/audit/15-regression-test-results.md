# Test results

## Batch 1: crashes and access

December 29, 2026. Backend only, with no database change.

| Check | Result |
|---|---|
| New tests | 15. The ones for each finding failed before its fix and pass now |
| Full backend suite | 1,726 tests: 1,719 passed, 6 failed, 1 skipped |
| Access probe, repeated for 5 accounts | Only the intended answers changed. No server errors |
| Search for calls to missing methods | 642 classes, none left |

The six failures are the community feed tests in A-19. They failed before this batch too.

Changed answers in the probe:

| Route | Account | Before | After |
|---|---|---|---|
| `POST /staff/bookings/{booking}/check-in` | Scorer | 200 | 403 |
| `POST /staff/guest-bookings/{booking}/cancel` | Scorer | 200 | 403 |
| `POST /admin/legal` with missing fields | Admin | 500 | 422 |
| Three sysadmin records that don't exist | Everyone except sysadmin | 404 | 403 |

The subscription errors, status changes, walk-ins and public tournament data are covered by the new tests.

Not run: the browser pass and frontend tests, because no frontend code changed.

## Batch 2: speed

December 29, 2026. No database change.

| Check | Result |
|---|---|
| New tests | 2 backend, 8 frontend |
| Full backend suite | 1,728 tests: 1,721 passed, the same 6 failed, 1 skipped |
| Frontend suites | Portal 323, player and API 134, all passed |
| Type check and lint | Clean |
| Offline front desk in Chrome | Passed, see [14](14-pwa-offline-audit.md) |

The browser specs in `e2e/` were not run, because they would reuse the development servers you have open.

## Batch 3: pages and layout

December 29, 2026. Frontend only; the backend did not change, so its suite was not repeated.

| Check | Result |
|---|---|
| New tests | 12 for text colours in both themes, 2 browser specs |
| Frontend suites | Portal 335, player and API 134, all passed |
| Type check and lint | Clean |
| Page check, 129 pages at 12 widths | See [08](08-responsive-audit.md). No crash or console error |
| Wrong addresses, old venue links, empty reports | Checked in Chrome, signed out and in |

The two new specs in `e2e/one-address.spec.ts` were not run themselves, because they would reuse the development servers you have open. The same behaviour was checked with a separate script on a temporary copy.

## Batch 4: portal loading and repeated queries

December 29, 2026. No database change.

| Check | Result |
|---|---|
| New tests | 6 backend, 6 frontend |
| Same answers as before | 104 recorded answers (13 addresses, 7 accounts and a visitor) are identical, byte for byte |
| Full backend suite | 1,734 tests: 1,727 passed, the same 6 failed, 1 skipped |
| Frontend suites | Portal 341, player and API 134, all passed |
| Type check and lint | No errors |
| Offline, updates and missing files in Chrome | See [14](14-pwa-offline-audit.md) |
| All 17 main admin pages in Chrome | All open |

One existing test changed: the tournament route test compared a route with its page directly, and now loads the page first. The browser specs in `e2e/` and the 129-page crawl were not repeated. The nginx change was tested later, in batch 5.

## Batch 5: search and sharing

December 29, 2026. No database change.

| Check | Result |
|---|---|
| New tests | 9 backend, 4 frontend |
| Full backend suite | 1,743 tests: 1,736 passed, the same 6 failed, 1 skipped |
| Frontend suites | Player and API 138, all passed |
| Type check and lint | No errors in the player app |
| The real nginx rules, in a separate local nginx | Rules valid. People and Googlebot get the app; Facebook and WhatsApp get cards; wrong addresses and missing app files answer 404 |
| Backend switched off | The app still opens, `/sitemap.xml` serves the fixed file, and link previews use the general card |
| Pages in Chrome through that nginx | Titles, "noindex" and canonical addresses are right, and the app still opens offline |

The portal suite was not repeated, because no portal or shared code changed. Not checked: the live server, real cards in Messenger or other apps, and Search Console. The browser specs in `e2e/` and the 129-page crawl were not repeated.

## Batch 6: public addresses

December 30, 2026. Two migrations, run only on temporary databases.

| Check | Result |
|---|---|
| New tests | 12 backend, 8 frontend |
| Full backend suite | 1,755 tests: 1,748 passed, the same 6 failed, 1 skipped |
| Frontend suites | Portal 345, player and API 142, all passed |
| Type check and lint | No errors |
| Adding, filling and removing the columns | Works on a temporary SQLite database. A second fill changes nothing, and "last updated" stays |
| Old and new addresses in Chrome, through the real nginx rules | Sessions, courts, bookings, matches, players and posts open both ways, and the address changes to the name. Player pages checked show no numbered links |
| Private records | A name opens nothing its number wouldn't |
| Offline in Chrome | Player and owner pages opened before open by name and by old number |

Seven existing test files changed, because they expected numbers in links. Not checked: MySQL, the time the fill takes on production-sized data, the organizer area and admin app in a browser, the browser specs in `e2e/`, and the 129-page crawl.
