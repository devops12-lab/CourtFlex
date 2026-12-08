# CourtFlex SEO Route Map

| Route Pattern | Shell | Access | Robots Policy | In `sitemap.xml` | Static HTML Snapshot | Schema.org JSON-LD |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | Player | Public | `index, follow` | Yes | Yes (`dist/index.html`) | `Organization`, `WebSite`, `SoftwareApplication`, `FAQPage` |
| `/courts` | Player | Public | `index, follow` | Yes | Yes (`dist/courts/index.html`) | `CollectionPage`, `BreadcrumbList` |
| `/sessions` | Player | Public | `index, follow` | Yes | Yes (`dist/sessions/index.html`) | `CollectionPage`, `BreadcrumbList` |
| `/tournaments` | Player | Public | `index, follow` | Yes | Yes (`dist/tournaments/index.html`) | `CollectionPage`, `BreadcrumbList` |
| `/rankings` | Player | Public | `index, follow` | Yes | Yes (`dist/rankings/index.html`) | `CollectionPage`, `BreadcrumbList` |
| `/join` | Player | Public | `index, follow` | Yes | Yes (`dist/join/index.html`) | `WebPage`, `BreadcrumbList` |
| `/join/owner` | Player | Public | `index, follow` | Yes | Yes (`dist/join/owner/index.html`) | `WebPage`, `BreadcrumbList` |
| `/join/organizer` | Player | Public | `index, follow` | Yes | Yes (`dist/join/organizer/index.html`) | `WebPage`, `BreadcrumbList` |
| `/venues/:slug` | Player | Public (dynamic) | `index, follow` | No (backend-only) | Runtime CSR | `SportsActivityLocation`, `BreadcrumbList` |
| `/courts/:courtId` | Player | Public (dynamic) | `index, follow` | No (backend-only) | Runtime CSR | `SportsActivityLocation`, `BreadcrumbList` |
| `/sessions/:sessionId` | Player | Public (dynamic) | `index, follow` | No (backend-only) | Runtime CSR | `SportsEvent`, `BreadcrumbList` |
| `/tournaments/:slug` | Player | Public (dynamic) | `index, follow` | No (backend-only) | Runtime CSR | `SportsEvent`, `BreadcrumbList` |
| `/venues/:slug/book` | Player | Public utility | `noindex, nofollow` | No | — | None |
| `/courts/:courtId/book` | Player | Redirect | `noindex, nofollow` | No | — | None |
| `/find-booking` | Player | Public utility | `noindex, nofollow` | No | — | None |
| `/matches/:matchId` | Player | Shareable live view | `noindex, nofollow` | No | — | None |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify`, `/onboarding` | Player | Auth | `noindex, nofollow` | No | — | None |
| `/home`, `/bookings/*`, `/me/*`, `/clubs/*`, `/matches/*`, `/players/*` | Player | Authenticated | `noindex, nofollow` | No | — | None |
| `/organizer/*` | Organizer | Authenticated | `noindex, nofollow` | No | — | None |
| `/owner/*` | Portal | Authenticated | `noindex, nofollow` + `X-Robots-Tag` | No | — | None |
| `/staff/*` | Portal | Authenticated | `noindex, nofollow` + `X-Robots-Tag` | No | — | None |
| `/admin/*` | Admin | Authenticated | `noindex, nofollow` + `X-Robots-Tag` | No | — | None |
| `*` (404) | All | Fallback | `noindex, nofollow` | No | — | None |
