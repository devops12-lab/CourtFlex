/**
 * Centralized SEO, Open Graph, Twitter Card, and Schema.org JSON-LD helpers
 * for CourtFlex (https://courtflex.online/).
 *
 * Strictly factual: never fabricates ratings, reviews, prices, or addresses.
 */

export const SITE_URL = "https://courtflex.online";
export const SITE_NAME = "CourtFlex";
export const DEFAULT_TITLE = "CourtFlex | Book Pickleball Courts, Join Games & Discover Tournaments";
export const DEFAULT_DESCRIPTION =
  "Discover pickleball courts, book playing sessions, join open play, and explore tournaments with CourtFlex. Connect with players, clubs, and sports facilities on one platform.";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;
export const DEFAULT_LOGO_URL = `${SITE_URL}/icons/icon-512.png`;

export interface SeoConfig {
  /** Page title. Formatted as `Page Name | CourtFlex` unless `rawTitle` is true. */
  title?: string;
  /** Use `title` verbatim without appending `| CourtFlex`. */
  rawTitle?: boolean;
  /** Concise, factual meta description (120–160 characters ideal). */
  description?: string;
  /** Canonical path (e.g. "/courts" or "/venues/metro-club") or absolute HTTPS URL. */
  canonicalPath?: string;
  /** Prevent search engine indexing (used for auth, dashboards, and utility routes). */
  noIndex?: boolean;
  /** Open Graph type (defaults to "website"). */
  ogType?: "website" | "article" | "profile";
  /** Absolute or root-relative share image URL (falls back to /og-image.png). */
  image?: string | null;
  /** Descriptive alt text for the share image. */
  imageAlt?: string;
  /** Optional Schema.org JSON-LD object(s) to attach to the document head. */
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function formatPageTitle(title?: string, rawTitle = false): string {
  if (!title || title.trim() === "") return DEFAULT_TITLE;
  if (rawTitle) return title.trim();
  const clean = title.trim();
  if (clean.endsWith(`| ${SITE_NAME}`) || clean === SITE_NAME) return clean;
  return `${clean} | ${SITE_NAME}`;
}

export function toAbsoluteUrl(pathOrUrl: string): string {
  const trimmed = pathOrUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (cleanPath === "/") return `${SITE_URL}/`;
  return `${SITE_URL}${cleanPath.replace(/\/+$/, "")}`;
}

export function resolveOgImage(image?: string | null): string {
  if (!image || image.trim() === "") return DEFAULT_OG_IMAGE;
  return toAbsoluteUrl(image);
}

// ── Schema.org JSON-LD Builders ──────────────────────────────────────────────

export function organizationSchema(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: {
      "@type": "ImageObject",
      url: DEFAULT_LOGO_URL,
      width: 512,
      height: 512,
    },
    description: DEFAULT_DESCRIPTION,
  };
}

export function websiteSchema(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    description: DEFAULT_DESCRIPTION,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/courts?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function softwareApplicationSchema(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    applicationCategory: "SportsApplication",
    operatingSystem: "Web, Android, iOS, Windows, macOS",
    url: `${SITE_URL}/`,
    description: DEFAULT_DESCRIPTION,
    image: DEFAULT_OG_IMAGE,
  };
}

export function webPageSchema(params: {
  name: string;
  description: string;
  path: string;
  type?: "WebPage" | "CollectionPage" | "AboutPage" | "FAQPage";
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": params.type ?? "WebPage",
    name: params.name,
    description: params.description,
    url: toAbsoluteUrl(params.path),
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
    },
  };
}

export function breadcrumbSchema(items: Array<{ name: string; path: string }>): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path),
    })),
  };
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const LANDING_FAQS: readonly FaqItem[] = [
  {
    question: "What is CourtFlex?",
    answer:
      "CourtFlex is a pickleball platform that brings court booking, open play sessions, community clubs, player rankings, and tournaments together in one web app for players, venue owners, and organizers.",
  },
  {
    question: "How do I book a pickleball court on CourtFlex?",
    answer:
      "Browse public venues on the Find Courts page, choose a venue and court, pick an available date and time slot, and confirm your reservation with the venue's accepted payment options such as GCash, Maya, or pay at court.",
  },
  {
    question: "How can I find pickleball courts near me?",
    answer:
      "Open the Courts directory to search by city, province, or venue name, filter indoor or outdoor courts, and inspect live availability and operating hours before booking.",
  },
  {
    question: "Can players join open play sessions without a full group?",
    answer:
      "Yes. Visit the Open Play page to browse upcoming sessions by skill level and location, register for a spot, check in at the court, and play in managed rotation queues.",
  },
  {
    question: "How do CourtFlex pickleball rankings work?",
    answer:
      "CourtFlex maintains separate ELO ratings for singles and doubles across barangay, city, province, and national leaderboards. Confirmed competitive matches update player ratings automatically.",
  },
  {
    question: "How can court owners register their venue on CourtFlex?",
    answer:
      "Venue owners can apply through the Owner Sign-Up page to list their courts, configure operating hours and pricing rules, accept online bookings, verify payment receipts, and manage staff roles.",
  },
  {
    question: "How can organizers host open play sessions and tournaments?",
    answer:
      "Approved organizers get a dedicated Organizer workspace to create clubs, schedule open play sessions with live queues, and run single-elimination, round-robin, or pool-knockout tournaments.",
  },
];

export function faqPageSchema(faqs: readonly FaqItem[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function sportsVenueSchema(params: {
  name: string;
  description?: string | null;
  path: string;
  image?: string | null;
  address?: string | null;
  city?: string | null;
  province?: string | null;
  telephone?: string | null;
  email?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "SportsActivityLocation",
    name: params.name,
    url: toAbsoluteUrl(params.path),
    sport: "Pickleball",
  };
  if (params.description) schema.description = params.description;
  if (params.image) schema.image = resolveOgImage(params.image);
  if (params.telephone) schema.telephone = params.telephone;
  if (params.email) schema.email = params.email;
  if (params.address || params.city || params.province) {
    schema.address = {
      "@type": "PostalAddress",
      ...(params.address ? { streetAddress: params.address } : {}),
      ...(params.city ? { addressLocality: params.city } : {}),
      ...(params.province ? { addressRegion: params.province } : {}),
      addressCountry: "PH",
    };
  }
  if (typeof params.latitude === "number" && typeof params.longitude === "number") {
    schema.geo = {
      "@type": "GeoCoordinates",
      latitude: params.latitude,
      longitude: params.longitude,
    };
  }
  return schema;
}

export function sportsEventSchema(params: {
  name: string;
  description?: string | null;
  path: string;
  startDate?: string | null;
  endDate?: string | null;
  locationName?: string | null;
  city?: string | null;
  province?: string | null;
  organizerName?: string | null;
  image?: string | null;
}): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: params.name,
    url: toAbsoluteUrl(params.path),
    sport: "Pickleball",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
  };
  if (params.description) schema.description = params.description;
  if (params.startDate) schema.startDate = params.startDate;
  if (params.endDate) schema.endDate = params.endDate;
  if (params.image) schema.image = resolveOgImage(params.image);
  if (params.locationName) {
    schema.location = {
      "@type": "Place",
      name: params.locationName,
      ...(params.city || params.province
        ? {
            address: {
              "@type": "PostalAddress",
              ...(params.city ? { addressLocality: params.city } : {}),
              ...(params.province ? { addressRegion: params.province } : {}),
              addressCountry: "PH",
            },
          }
        : {}),
    };
  }
  if (params.organizerName) {
    schema.organizer = {
      "@type": "Organization",
      name: params.organizerName,
    };
  }
  return schema;
}
