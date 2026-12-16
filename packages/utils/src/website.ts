export const getWebsiteDomain = ({
  domain,
  slug,
}: {
  domain?: string | null;
  slug: string;
}) => {
  return domain ? domain : `${slug}.${process.env.PUBLIC_DOMAIN}`;
};

export const getWebsiteUrl = ({
  slug,
  domain,
}: {
  slug: string;
  domain?: string | null;
}) => {
  const schema = domain?.startsWith("localhost") ? "http" : "https";
  return `${schema}://${getWebsiteDomain({ domain, slug })}`;
};

/** Join a website origin with a path, or return pathOrUrl unchanged when already absolute. */
export function toAbsoluteWebsiteUrl(
  websiteUrl: string,
  pathOrUrl: string,
): string {
  const trimmed = pathOrUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  const base = websiteUrl.replace(/\/$/, "");
  const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

/** Absolute customer-website URL for a page. `home` and an empty slug are the site root. */
export function customerPageUrl(
  websiteUrl: string,
  slug?: string | null,
  published = true,
): string | undefined {
  if (!published) return undefined;

  const clean = slug?.replace(/^\/+/, "").trim();
  if (!clean || clean === "home") {
    try {
      const url = new URL(websiteUrl.trim());
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        return undefined;
      }

      if (
        !url.hostname ||
        url.hostname === "undefined" ||
        url.hostname.endsWith(".undefined")
      ) {
        return undefined;
      }

      return `${url.origin}/`;
    } catch {
      return undefined;
    }
  }

  return publishedPageUrl(websiteUrl, { published: true, slug: clean });
}

export const publishedPageUrl = (
  websiteUrl: string,
  page?: { published?: boolean; slug?: string | null } | null,
) => {
  if (!page?.published) return undefined;

  const slug = page.slug?.replace(/^\/+/, "").trim();
  if (!slug) return undefined;

  try {
    const url = new URL(websiteUrl.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    if (
      !url.hostname ||
      url.hostname === "undefined" ||
      url.hostname.endsWith(".undefined")
    ) {
      return undefined;
    }

    return `${url.origin}/${slug}`;
  } catch {
    return undefined;
  }
};

export const getAdminUrl = () => {
  const schema = process.env.ADMIN_DOMAIN?.startsWith("localhost")
    ? "http"
    : "https";

  return `${schema}://${process.env.ADMIN_DOMAIN}`;
};

export const getAppsExternalUrl = () => {
  const schema = process.env.APPS_EXTERNAL_DOMAIN?.startsWith("localhost")
    ? "http"
    : "https";

  return `${schema}://${process.env.APPS_EXTERNAL_DOMAIN}`;
};
