# CourtFlex SEO Deployment & Verification Checklist

## 1. Pre-Deploy Build Configuration
- Optional search-engine verification env vars (set during `pnpm build` / Docker build if using meta-tag verification instead of DNS TXT):
  - `VITE_GOOGLE_SITE_VERIFICATION=<token>`
  - `VITE_BING_SITE_VERIFICATION=<token>`
- Rebuild and deploy the frontend container:
  ```bash
  docker compose up -d --build
  ```

## 2. Live HTTP & Crawler Checks (Post-Deploy)
Verify each endpoint returns `200 OK` with expected headers on `https://courtflex.online`:
- `curl -I https://courtflex.online/robots.txt` → `200 OK`, `Content-Type: text/plain`
- `curl -I https://courtflex.online/sitemap.xml` → `200 OK`, `Content-Type: application/xml`
- `curl -I https://courtflex.online/llms.txt` → `200 OK`, `Content-Type: text/plain`
- `curl -I https://courtflex.online/og-image.png` → `200 OK`, `Content-Type: image/png`
- `curl -s https://courtflex.online/courts | grep -i "<title>"` → `<title>Find Pickleball Courts | CourtFlex</title>`
- `curl -I https://courtflex.online/admin/` → includes `X-Robots-Tag: noindex, nofollow`
- `curl -I https://courtflex.online/owner/` → includes `X-Robots-Tag: noindex, nofollow`
- `curl -I https://courtflex.online/staff/` → includes `X-Robots-Tag: noindex, nofollow`

## 3. Search Engine Console Setup (Manual Operator Steps)
1. **Google Search Console** (`https://search.google.com/search-console`):
   - Add domain property `courtflex.online` (recommended via Cloudflare DNS TXT record) or URL-prefix property `https://courtflex.online/` (using `VITE_GOOGLE_SITE_VERIFICATION`).
   - Submit sitemap: `https://courtflex.online/sitemap.xml`.
   - Use **URL Inspection** on `/`, `/courts`, `/sessions`, `/tournaments`, `/rankings` and request indexing.
2. **Bing Webmaster Tools** (`https://www.bing.com/webmasters`):
   - Import from Google Search Console or verify via DNS / `VITE_BING_SITE_VERIFICATION`.
   - Submit sitemap: `https://courtflex.online/sitemap.xml` (feeds Bing, Yahoo, DuckDuckGo, and Microsoft Copilot).
3. **Structured Data & Social Card Validation**:
   - Test `https://courtflex.online/` and a live venue URL in Google Rich Results Test (`https://search.google.com/test/rich-results`) and Schema Markup Validator (`https://validator.schema.org/`).
   - Test Open Graph & Twitter/X Cards using Facebook Sharing Debugger, LinkedIn Post Inspector, and X Card Validator.
4. **Core Web Vitals**:
   - Run PageSpeed Insights (`https://pagespeed.web.dev/`) on mobile & desktop for `/` and `/courts`; confirm LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1.

> **Important:** Technical SEO readiness does not guarantee immediate indexing, rankings, or AI citations. Monitor indexing coverage and search queries directly in Google Search Console and Bing Webmaster Tools.
