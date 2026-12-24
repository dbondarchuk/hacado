/** Classify links against the current admin page, including same-origin public pages. */
export function isExternalChatLink(
  href: string | undefined,
  pageUrl: string | undefined,
) {
  if (!href || !pageUrl) return false;

  try {
    const page = new URL(pageUrl);
    const target = new URL(href, page);
    if (target.protocol !== "http:" && target.protocol !== "https:") {
      return false;
    }

    if (target.origin !== page.origin) return true;
    if (href.startsWith("#") || href.startsWith("?")) return false;

    return !/^\/(dashboard|auth)(\/|$)/.test(target.pathname);
  } catch {
    return false;
  }
}
