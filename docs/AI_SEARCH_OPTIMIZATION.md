# CourtFlex AI Search Optimization (GEO & AEO)

**Domain:** `https://courtflex.online/`

---

## 1. Generative Engine Optimization (GEO)

AI search engines (ChatGPT Search, Perplexity, Google Gemini / AI Overviews, Microsoft Copilot, Claude) often fetch initial HTML without running heavy client-side JavaScript. CourtFlex addresses this in three layers:

1. **Static Route HTML Snapshots (`scripts/prerender-seo.mjs`)**:
   - Every static public route (`/`, `/courts`, `/sessions`, `/tournaments`, `/rankings`, `/join`, `/join/owner`, `/join/organizer`) serves a pre-built `index.html` containing factual `<title>`, `<meta name="description">`, Schema.org JSON-LD, and crawlable `<noscript>` semantic HTML explaining what CourtFlex does and linking to public pages.
2. **Machine-Readable Discovery (`/llms.txt`)**:
   - Published at `https://courtflex.online/llms.txt` (`apps/player/public/llms.txt`).
   - Summarizes CourtFlex's identity, core features (court booking, open play queues, geographic ELO rankings, tournaments, clubs, venue owner & organizer tools), target audiences, and canonical public URLs.
   - Treated as an emerging discovery convention (not a guaranteed ranking factor). Never exposes private routes, internal APIs, or user data.
3. **Structured Entity Identity (`Organization`, `WebSite`, `SoftwareApplication`)**:
   - Consistent organization name, official URL, 512×512 logo, and SearchAction across the site so AI engines disambiguate CourtFlex accurately.

---

## 2. Answer Engine Optimization (AEO)

- Added a visible, crawlable **Questions & Answers (`#faq`)** section on [LandingPage.tsx](file:///C:/Users/ec.40021031/Documents/edscodes/myprojects/CourtFlex/apps/player/src/pages/landing/LandingPage.tsx) backed by `LANDING_FAQS` in `packages/features/src/seo/seo.ts`.
- Answers are rendered in plain `<dl><dt>/<dd></dl>` markup (never hidden behind JS-only click states) and mirrored in `FAQPage` JSON-LD and `<noscript>` fallback HTML.
- Covers real, verified product capabilities only: what CourtFlex is, how court booking works, finding nearby courts, joining open play, how ELO rankings work, venue owner registration, and organizer workflows.
- Note: Search engines independently decide whether to display FAQ rich results; structured markup ensures eligibility without guaranteeing display.

---

## 3. AI Crawler Policy (`robots.txt`)

`apps/player/public/robots.txt` distinguishes between:
- **Search & AI discovery crawlers** (`Googlebot`, `Bingbot`, `OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`): Allowed on public discovery pages, disallowed on `/api/`, `/sanctum/`, `/admin/`, `/owner/`, `/staff/`, `/organizer/`, `/home`, `/bookings`, `/me`, and auth routes.
- **Model-training crawlers** (`GPTBot`, `ClaudeBot`): Explicitly separated in `robots.txt` so operators can independently toggle training-bot access (`Disallow: /`) without blocking search/discovery bots (`OAI-SearchBot`, `Claude-SearchBot`).
- `robots.txt` is paired with `<meta name="robots" content="noindex, nofollow">` and Nginx `X-Robots-Tag` headers on protected shells because `robots.txt` alone does not prevent indexing of linked URLs.
