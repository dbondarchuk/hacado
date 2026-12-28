import { customHtml } from "../blocks";
import { site, SUPPORT_EMAIL } from "../content/site";

const SITE_URL = "https://hacado.com";
const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

function pageUrl(slug: string) {
  return slug === "home" ? `${SITE_URL}/` : `${SITE_URL}/${slug}`;
}

export function jsonLd(data: Record<string, unknown>) {
  const json = JSON.stringify({
    "@context": "https://schema.org",
    ...data,
  }).replace(/</g, "\\u003c");

  return customHtml(`<script type="application/ld+json">${json}</script>`);
}

export function faqJsonLd(faqs: { q: string; a: string }[]) {
  return jsonLd({
    "@type": "FAQPage",
    mainEntity: faqs.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  });
}

export function softwareApplicationJsonLd() {
  return jsonLd({
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/#software`,
    name: site.name,
    url: `${SITE_URL}/`,
    description: site.tagline,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web browser",
    provider: { "@id": ORGANIZATION_ID },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      url: `${SITE_URL}/pricing`,
    },
  });
}

export function siteJsonLd() {
  return jsonLd({
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        name: site.name,
        url: `${SITE_URL}/`,
        description: site.tagline,
        logo: `${SITE_URL}/assets/logo.svg`,
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: SUPPORT_EMAIL,
          url: `${SITE_URL}/support`,
        },
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        name: site.name,
        url: `${SITE_URL}/`,
        description: site.tagline,
        publisher: { "@id": ORGANIZATION_ID },
      },
    ],
  });
}

export function webPageJsonLd(page: {
  slug: string;
  title: string;
  description: string;
}) {
  const url = pageUrl(page.slug);
  return jsonLd({
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: page.slug === "home" ? site.name : page.title,
    description: page.description,
    isPartOf: { "@id": WEBSITE_ID },
    ...(page.slug === "home"
      ? {}
      : { breadcrumb: { "@id": `${url}#breadcrumb` } }),
    ...(page.slug === "home"
      ? { about: { "@id": `${SITE_URL}/#software` } }
      : {}),
  });
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return jsonLd({
    "@type": "BreadcrumbList",
    "@id": `${SITE_URL}${items[items.length - 1]!.path}#breadcrumb`,
    itemListElement: items.map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: `${SITE_URL}${path}`,
    })),
  });
}
