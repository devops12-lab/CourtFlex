import { useEffect } from "react";
import {
  DEFAULT_DESCRIPTION,
  SITE_NAME,
  formatPageTitle,
  resolveOgImage,
  toAbsoluteUrl,
  type SeoConfig,
} from "./seo";

function upsertMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertCanonical(href: string) {
  const existing = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]'));
  let primary = existing[0];
  if (!primary) {
    primary = document.createElement("link");
    primary.setAttribute("rel", "canonical");
    document.head.appendChild(primary);
  }
  primary.setAttribute("href", href);
  // Guarantee there is never a duplicate canonical tag in <head>.
  for (let i = 1; i < existing.length; i++) {
    existing[i]?.remove();
  }
}

function replaceJsonLd(schemas: Array<Record<string, unknown>>) {
  document.head.querySelectorAll('script[type="application/ld+json"][data-seo-ld="true"]').forEach((n) => n.remove());
  for (const schema of schemas) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.dataset.seoLd = "true";
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
  }
}

/**
 * Synchronizes document title, meta description, canonical URL, robots policy,
 * Open Graph / Twitter Card tags, and JSON-LD structured data during client-side
 * navigation.
 */
export function useSeo(config: SeoConfig) {
  const hasExplicitTitle = config.title !== undefined;
  const fullTitle = formatPageTitle(config.title, config.rawTitle);
  const description = (config.description?.trim() || DEFAULT_DESCRIPTION).slice(0, 320);
  const canonicalPath =
    config.canonicalPath ?? (typeof window !== "undefined" ? window.location.pathname : "/");
  const canonicalUrl = toAbsoluteUrl(canonicalPath);
  const robots = config.noIndex ? "noindex, nofollow" : "index, follow";
  const ogType = config.ogType ?? "website";
  const imageUrl = resolveOgImage(config.image);
  const imageAlt = config.imageAlt?.trim() || fullTitle;
  const ldPayload = config.jsonLd
    ? Array.isArray(config.jsonLd)
      ? config.jsonLd
      : [config.jsonLd]
    : [];
  const ldKey = JSON.stringify(ldPayload);

  useEffect(() => {
    if (hasExplicitTitle) {
      document.title = fullTitle;
    }
    upsertMeta("name", "description", description);
    upsertMeta("name", "robots", robots);
    upsertCanonical(canonicalUrl);

    upsertMeta("property", "og:type", ogType);
    upsertMeta("property", "og:site_name", SITE_NAME);
    upsertMeta("property", "og:locale", "en_PH");
    upsertMeta("property", "og:title", fullTitle);
    upsertMeta("property", "og:description", description);
    upsertMeta("property", "og:url", canonicalUrl);
    upsertMeta("property", "og:image", imageUrl);
    upsertMeta("property", "og:image:alt", imageAlt);

    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", fullTitle);
    upsertMeta("name", "twitter:description", description);
    upsertMeta("name", "twitter:image", imageUrl);
    upsertMeta("name", "twitter:image:alt", imageAlt);

    replaceJsonLd(ldPayload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullTitle, description, robots, canonicalUrl, ogType, imageUrl, imageAlt, ldKey]);
}

/** Declarative wrapper around `useSeo` for route components. */
export function SeoHead(props: SeoConfig) {
  useSeo(props);
  return null;
}
