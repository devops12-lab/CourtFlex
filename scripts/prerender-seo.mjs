/**
 * Post-build SEO HTML snapshot generator for CourtFlex static public routes.
 *
 * Emits route-specific `index.html` files in `apps/player/dist/<route>/index.html`
 * with unique `<title>`, `<meta name="description">`, `<link rel="canonical">`,
 * Open Graph, Twitter Card, Schema.org JSON-LD, optional Search Console / Bing
 * verification tags, and crawlable `<noscript>` semantic HTML so non-JS search
 * engines, AI crawlers, and social unfurlers read accurate page content immediately.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST = join(ROOT, "apps", "player", "dist");
const SITE_URL = "https://courtflex.online";
const SITE_NAME = "CourtFlex";
const OG_IMAGE = `${SITE_URL}/og-image.png`;
const LOGO_URL = `${SITE_URL}/icons/icon-512.png`;

const GOOGLE_VERIFY = (process.env.VITE_GOOGLE_SITE_VERIFICATION ?? "").trim();
const BING_VERIFY = (process.env.VITE_BING_SITE_VERIFICATION ?? "").trim();

const FAQS = [
  {
    q: "What is CourtFlex?",
    a: "CourtFlex is a pickleball platform that brings court booking, open play sessions, community clubs, player rankings, and tournaments together in one web app for players, venue owners, and organizers.",
  },
  {
    q: "How do I book a pickleball court on CourtFlex?",
    a: "Browse public venues on the Find Courts page, choose a venue and court, pick an available date and time slot, and confirm your reservation with the venue's accepted payment options such as GCash, Maya, or pay at court.",
  },
  {
    q: "How can I find pickleball courts near me?",
    a: "Open the Courts directory to search by city, province, or venue name, filter indoor or outdoor courts, and inspect live availability and operating hours before booking.",
  },
  {
    q: "Can players join open play sessions without a full group?",
    a: "Yes. Visit the Open Play page to browse upcoming sessions by skill level and location, register for a spot, check in at the court, and play in managed rotation queues.",
  },
  {
    q: "How do CourtFlex pickleball rankings work?",
    a: "CourtFlex maintains separate ELO ratings for singles and doubles across barangay, city, province, and national leaderboards. Confirmed competitive matches update player ratings automatically.",
  },
  {
    q: "How can court owners register their venue on CourtFlex?",
    a: "Venue owners can apply through the Owner Sign-Up page to list their courts, configure operating hours and pricing rules, accept online bookings, verify payment receipts, and manage staff roles.",
  },
  {
    q: "How can organizers host open play sessions and tournaments?",
    a: "Approved organizers get a dedicated Organizer workspace to create clubs, schedule open play sessions with live queues, and run single-elimination, round-robin, or pool-knockout tournaments.",
  },
];

function abs(path) {
  return path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}

function breadcrumbs(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: abs(item.path),
    })),
  };
}

const ROUTES = [
  {
    path: "/",
    title: "CourtFlex | Book Pickleball Courts, Join Games & Discover Tournaments",
    description:
      "Discover pickleball courts, book playing sessions, join open play, and explore tournaments with CourtFlex. Connect with players, clubs, and sports facilities on one platform.",
    h1: "Book Pickleball Courts, Join Open Play & Discover Tournaments",
    summary:
      "CourtFlex connects pickleball players, venue owners, clubs, and tournament organizers in one platform. Search nearby courts, join open play rotation queues, climb ELO rankings, and enter tournaments.",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        logo: { "@type": "ImageObject", url: LOGO_URL, width: 512, height: 512 },
        description:
          "Discover pickleball courts, book playing sessions, join open play, and explore tournaments with CourtFlex.",
      },
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/courts?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: SITE_NAME,
        applicationCategory: "SportsApplication",
        operatingSystem: "Web, Android, iOS, Windows, macOS",
        url: `${SITE_URL}/`,
        image: OG_IMAGE,
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
    includeFaqs: true,
  },
  {
    path: "/courts",
    title: "Find Pickleball Courts | CourtFlex",
    description:
      "Browse public pickleball venues and courts across the Philippines. Filter by city, indoor or outdoor surface, operating hours, and book available time slots online.",
    h1: "Find Pickleball Courts",
    summary:
      "Search public pickleball venues and courts by city, province, or venue name, inspect live court availability and hourly rates, and reserve your time slot online.",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Find Pickleball Courts | CourtFlex",
        url: abs("/courts"),
      },
      breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Courts", path: "/courts" },
      ]),
    ],
  },
  {
    path: "/sessions",
    title: "Pickleball Open Play Sessions | CourtFlex",
    description:
      "Join upcoming pickleball open play sessions near you. Filter by skill level and venue, register online, and play in managed rotation queues on CourtFlex.",
    h1: "Pickleball Open Play Sessions",
    summary:
      "Discover upcoming public pickleball open play sessions, filter by skill level and location, register for a slot, and join live court rotation queues.",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Pickleball Open Play Sessions | CourtFlex",
        url: abs("/sessions"),
      },
      breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Open Play", path: "/sessions" },
      ]),
    ],
  },
  {
    path: "/tournaments",
    title: "Pickleball Tournaments | CourtFlex",
    description:
      "Explore public pickleball tournaments on CourtFlex. Follow single-elimination, round-robin, and pool-knockout draws, schedules, and live results.",
    h1: "Pickleball Tournaments",
    summary:
      "Browse upcoming and active pickleball tournaments with single-elimination, round-robin, and pool-knockout draws, schedules, and live match scores.",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Pickleball Tournaments | CourtFlex",
        url: abs("/tournaments"),
      },
      breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Tournaments", path: "/tournaments" },
      ]),
    ],
  },
  {
    path: "/rankings",
    title: "Pickleball Rankings & Leaderboards | CourtFlex",
    description:
      "View official CourtFlex pickleball rankings for singles and doubles across barangay, city, province, and Philippines leaderboards.",
    h1: "Pickleball Rankings & Leaderboards",
    summary:
      "Track singles and doubles ELO pickleball rankings across barangay, city, province, and national leaderboards on CourtFlex.",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Pickleball Rankings & Leaderboards | CourtFlex",
        url: abs("/rankings"),
      },
      breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Rankings", path: "/rankings" },
      ]),
    ],
  },
  {
    path: "/join",
    title: "For Court Owners & Organizers | CourtFlex",
    description:
      "Bring your pickleball venue or community club to CourtFlex. Manage online court bookings, open play queues, club memberships, and tournaments.",
    h1: "Bring Your Venue or Club to CourtFlex",
    summary:
      "Register a pickleball venue to manage court bookings and staff, or apply as an organizer to run clubs, open play sessions, and tournaments.",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "For Court Owners & Organizers | CourtFlex",
        url: abs("/join"),
      },
      breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Join CourtFlex", path: "/join" },
      ]),
    ],
  },
  {
    path: "/join/owner",
    title: "Register Your Pickleball Venue | CourtFlex",
    description:
      "Register your pickleball venue on CourtFlex to list courts, manage schedules and pricing, accept online payments, and coordinate facility staff.",
    h1: "Register Your Pickleball Venue",
    summary:
      "Apply to list your pickleball facility on CourtFlex with online court scheduling, pricing rules, GCash/Maya receipt verification, and staff permissions.",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "Register Your Pickleball Venue | CourtFlex",
        url: abs("/join/owner"),
      },
      breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Join CourtFlex", path: "/join" },
        { name: "Register Venue", path: "/join/owner" },
      ]),
    ],
  },
  {
    path: "/join/organizer",
    title: "Become a Pickleball Organizer | CourtFlex",
    description:
      "Apply as a CourtFlex organizer to create community pickleball clubs, host open play sessions with live queues, and run tournaments.",
    h1: "Become a Pickleball Organizer",
    summary:
      "Apply for an organizer account on CourtFlex to launch community pickleball clubs, schedule open play sessions, and run structured tournaments.",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "Become a Pickleball Organizer | CourtFlex",
        url: abs("/join/organizer"),
      },
      breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Join CourtFlex", path: "/join" },
        { name: "Become an Organizer", path: "/join/organizer" },
      ]),
    ],
  },
];

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildHeadTags(route) {
  const canonical = abs(route.path);
  const lines = [
    `<meta name="robots" content="index, follow" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="en_PH" />`,
    `<meta property="og:title" content="${esc(route.title)}" />`,
    `<meta property="og:description" content="${esc(route.description)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    `<meta property="og:image" content="${OG_IMAGE}" />`,
    `<meta property="og:image:alt" content="${esc(route.title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(route.title)}" />`,
    `<meta name="twitter:description" content="${esc(route.description)}" />`,
    `<meta name="twitter:image" content="${OG_IMAGE}" />`,
    `<meta name="twitter:image:alt" content="${esc(route.title)}" />`,
  ];

  if (GOOGLE_VERIFY) {
    lines.push(`<meta name="google-site-verification" content="${esc(GOOGLE_VERIFY)}" />`);
  }
  if (BING_VERIFY) {
    lines.push(`<meta name="msvalidate.01" content="${esc(BING_VERIFY)}" />`);
  }

  for (const ld of route.jsonLd) {
    lines.push(`<script type="application/ld+json" data-seo-ld="true">${JSON.stringify(ld)}</script>`);
  }

  return lines.join("\n    ");
}

function buildNoscript(route) {
  const faqHtml = route.includeFaqs
    ? `<section><h2>Frequently Asked Questions</h2><dl>${FAQS.map(
        (f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`,
      ).join("")}</dl></section>`
    : "";

  return `<noscript><main><h1>${esc(route.h1)}</h1><p>${esc(route.summary)}</p><nav aria-label="Public pages"><a href="/courts">Find Courts</a> · <a href="/sessions">Open Play</a> · <a href="/tournaments">Tournaments</a> · <a href="/rankings">Rankings</a> · <a href="/join">For Court Owners &amp; Organizers</a></nav>${faqHtml}</main></noscript>`;
}

const baseHtml = readFileSync(join(DIST, "index.html"), "utf8");

for (const route of ROUTES) {
  let html = baseHtml
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(route.title)}</title>`)
    .replace(
      /<meta name="description" content="[^"]*"\s*\/>/,
      `<meta name="description" content="${esc(route.description)}" />`,
    )
    .replace("</head>", `    ${buildHeadTags(route)}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root"></div>\n    ${buildNoscript(route)}`);

  const outFile = route.path === "/" ? join(DIST, "index.html") : join(DIST, route.path.slice(1), "index.html");
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, html, "utf8");
}

console.log(`Generated ${ROUTES.length} static SEO HTML snapshots in ${DIST}`);
