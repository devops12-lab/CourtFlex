# Search and sharing

Checked on 31 guest pages. Titles, descriptions, canonical addresses and structured data are present on the main pages and match what is shown. Private pages are marked "noindex" and also need sign-in.

| Finding | Detail | Status |
|---|---|---|
| Fixed sitemap (A-15) | Only fixed pages were listed; no venue, session or tournament | Fixed: `/sitemap.xml` lists the public ones, each with the time it last changed |
| Generic link previews (A-15) | Facebook, Messenger and others don't run JavaScript, so a shared venue showed the CourtFlex card | Fixed: they get the page's own title, text and picture |
| Wrong addresses (A-10) | Returned status 200 | Fixed: nginx returns 404 with the app's "not found" page |
| Missing venues, courts and events | Looked like an indexable page to search engines | Fixed: marked "noindex". The status is still 200 for people and 404 for link previews |
| Empty reports indexed (A-16) | Title "Final report", no content until the event ends | Fixed: "noindex" until a report exists |
| Bracket and live pages | Indexed without event data, and link-only ones weren't marked "noindex" | Fixed: a bracket points search engines to its tournament, and link-only pages are "noindex" |
| Numbers in indexed addresses (A-07) | `/sessions/1`, `/courts/1` | Fixed: names in addresses, see [06](06-public-identifier-migration.md) |

No move to server-side rendering is needed for any of this. Not checked: Search Console, Lighthouse scores and the live site.

## How it works

- **Sitemap:** the backend builds it at most every 15 minutes. It lists only what a signed-out visitor can find: approved venues with a working subscription, their open courts, public sessions still to come, and public tournaments that aren't cancelled. Something made private can stay listed for up to 15 minutes; its page closes at once. If the backend is down, the fixed file is served.
- **Old numbered links** still open, and the page names its new address as the one to index. Link previews do the same.
- **Link previews:** nginx recognises the apps that draw cards and asks the backend. People and search engines always get the app. A private, draft or removed page gives no card. A link-only event gives one only for its full link.
- **New pages:** a page added to the player app must also be added to the list in `deploy/nginx/default.conf`. `apps/player/src/app/nginx-pages.test.ts` fails until it is.

Facebook and others keep a card for days. After an edit, use the app's own refresh tool, such as Facebook's Sharing Debugger.
