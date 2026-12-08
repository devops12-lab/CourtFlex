# CourtFlex SEO Implementation

**Domain:** `https://courtflex.online/`  
**Scope:** Strictly frontend-only (`CourtFlex` monorepo). Zero Laravel backend modifications.

---

## 1. Centralized SEO & Structured Data Architecture

- **[packages/features/src/seo/seo.ts](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/packages/features/src/seo/seo.ts)**:
  - Canonical site constants (`SITE_URL = "https://courtflex.online"`, `SITE_NAME = "CourtFlex"`, default title/description, `/og-image.png`, `/icons/icon-512.png`).
  - Title formatter (`Page Name | CourtFlex`) and URL normalization (`toAbsoluteUrl`, `resolveOgImage`).
  - Schema.org JSON-LD builders: `organizationSchema`, `websiteSchema`, `softwareApplicationSchema`, `webPageSchema`, `breadcrumbSchema`, `faqPageSchema`, `sportsVenueSchema`, `sportsEventSchema`.
  - Shared factual FAQ source (`LANDING_FAQS`) so visible copy and `FAQPage` JSON-LD stay 100% in sync.
- **[packages/features/src/seo/useSeo.ts](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/packages/features/src/seo/useSeo.ts)**:
  - Zero-dependency React hook (`useSeo`) and `<SeoHead />` component updating `document.title`, `<meta name="description">`, `<meta name="robots">`, deduplicated single `<link rel="canonical">`, Open Graph (`og:*`), Twitter/X (`twitter:*`), and `<script type="application/ld+json" data-seo-ld="true">` on every navigation.

---

## 2. Route-Level & Dynamic Page SEO

- **[apps/player/src/app/RouteSeo.tsx](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/player/src/app/RouteSeo.tsx)**: Mounted in `apps/player/src/app/App.tsx`; provides baseline metadata for all static public routes and enforces `noindex, nofollow` across all auth, transactional, player dashboard, organizer dashboard, and 404 routes.
- **Dynamic Public Pages**:
  - [ClubPage.tsx](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/player/src/pages/ClubPage.tsx) (`/venues/:slug`): Dynamic venue title/description, venue cover/logo as `og:image`, `SportsActivityLocation` + `BreadcrumbList` JSON-LD.
  - [CourtPage.tsx](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/player/src/pages/CourtPage.tsx) (`/courts/:courtId`): Dynamic court title/description, court photo as `og:image`, `SportsActivityLocation` + `BreadcrumbList` JSON-LD.
  - [SessionPage.tsx](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/player/src/pages/SessionPage.tsx) (`/sessions/:sessionId`): Dynamic open play title/description, `SportsEvent` + `BreadcrumbList` JSON-LD.
  - [TournamentsPages.tsx](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/player/src/pages/tournaments/TournamentsPages.tsx) (`/tournaments/:slug`): Dynamic tournament title/description, `SportsEvent` + `BreadcrumbList` JSON-LD (automatically marked `noindex` when viewed under `/organizer/tournaments/:slug`).
- **AEO FAQ Section**: Added `#faq` to [LandingPage.tsx](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/player/src/pages/landing/LandingPage.tsx) rendering visible Q&A cards matching `LANDING_FAQS`.

---

## 3. Static HTML Snapshots & Discovery Assets

- **[scripts/prerender-seo.mjs](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/scripts/prerender-seo.mjs)**: Runs automatically after `vite build` in `apps/player/package.json` to emit route-specific `index.html` snapshots (`dist/index.html`, `dist/courts/index.html`, `dist/sessions/index.html`, `dist/tournaments/index.html`, `dist/rankings/index.html`, `dist/join/index.html`, `dist/join/owner/index.html`, `dist/join/organizer/index.html`) with unique head tags, JSON-LD, optional Search Console/Bing verification meta tags (`VITE_GOOGLE_SITE_VERIFICATION`, `VITE_BING_SITE_VERIFICATION`), and crawlable `<noscript>` semantic content.
- **Public Discovery Files**: `apps/player/public/robots.txt`, `apps/player/public/sitemap.xml`, `apps/player/public/llms.txt`, and `apps/player/public/og-image.png` (`1200×630`).
- **Nginx & Workbox Hardening**:
  - [apps/player/vite.config.ts](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/player/vite.config.ts): Excluded `/robots.txt`, `/sitemap.xml`, and `/llms.txt` from Workbox `navigateFallbackDenylist`.
  - [deploy/nginx/default.conf](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/deploy/nginx/default.conf): Added explicit MIME/cache rules for `/robots.txt`, `/sitemap.xml`, `/llms.txt`, and `X-Robots-Tag: noindex, nofollow` headers on `/owner/`, `/staff/`, and `/admin/`.
  - [apps/portal/index.html](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/portal/index.html) & [apps/admin/index.html](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/admin/index.html): Added static `<meta name="robots" content="noindex, nofollow" />`.

---

## 4. Dependencies

- **Zero new npm dependencies added.** All SEO, JSON-LD, and post-build HTML snapshot generation uses native React 19, Vite, and Node.js built-ins.
