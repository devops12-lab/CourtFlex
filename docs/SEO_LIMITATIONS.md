# CourtFlex Frontend-Only SEO Limitations & Backend/Edge Recommendations

Per project constraints, **zero Laravel backend files were modified**. The following capabilities cannot be achieved cleanly from a static frontend SPA alone and are recommended as future backend or edge-proxy enhancements:

## 1. Dynamic Database-Backed `sitemap.xml`
- **Current state**: `apps/player/public/sitemap.xml` lists all 8 canonical static public routes (`/`, `/courts`, `/sessions`, `/tournaments`, `/rankings`, `/join`, `/join/owner`, `/join/organizer`).
- **Limitation**: Public dynamic entities (`/venues/:slug`, `/courts/:courtId`, `/sessions/:sessionId`, `/tournaments/:slug`) live in the MySQL database and change continuously as venues and tournaments are created or retired.
- **Recommended backend/deployment enhancement**:
  - Expose a cached Laravel endpoint `GET /sitemap.xml` (or a sitemap index pointing to `/sitemap-static.xml` + `/sitemap-venues.xml` + `/sitemap-tournaments.xml`) that queries active public venues and upcoming/active public tournaments with accurate `lastmod` timestamps, and proxy `/sitemap*.xml` in `deploy/nginx/default.conf`.

## 2. Server-Side HTML / Edge Prerendering for Dynamic Public Slugs
- **Current state**: Static public routes receive full pre-built HTML snapshots via `scripts/prerender-seo.mjs`. Dynamic routes (`/venues/:slug`, `/courts/:courtId`, `/sessions/:sessionId`, `/tournaments/:slug`) update `<title>`, `<meta>`, canonical, OG tags, and JSON-LD at runtime via React (`useSeo`).
- **Limitation**: Crawlers or social share bots that do not execute JavaScript (e.g. Facebook, X, Messenger, Telegram, Discord, `OAI-SearchBot`, `PerplexityBot`) will see the default root OG metadata when unfurling an individual `/venues/<slug>` or `/tournaments/<slug>` link.
- **Recommended deployment enhancement**:
  - Add a lightweight Cloudflare Worker / Nginx subrequest / Prerender proxy that intercepts crawler user-agents on `/venues/*`, `/courts/*`, `/sessions/*`, and `/tournaments/*` and injects entity-specific `<title>`, `og:*`, and JSON-LD from the public API before returning `index.html`.

## 3. True HTTP `404` Status Code on Unknown SPA Routes
- **Current state**: Nginx rewrites unknown paths under `/` to `/index.html` (`200 OK`), and React renders `<NotFound />` with `<meta name="robots" content="noindex, nofollow">` (soft 404).
- **Recommended enhancement**: Return HTTP `404` for unknown routes at the edge/SSR layer if full SSR is adopted later.

## 4. Public Content Opportunities Not Yet Implemented in Product
- Proposed routes such as `/about`, `/pricing`, `/contact`, `/blog`, and city-specific landing pages (`/courts/{city}`) were intentionally **not** created as thin or empty placeholder pages because the corresponding CMS/editorial features do not exist yet. Once real content or city-level venue density exists, they can be added using the `useSeo` + `scripts/prerender-seo.mjs` pipeline.
