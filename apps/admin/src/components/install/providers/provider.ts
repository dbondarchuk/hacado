import type { BusinessImport } from "../import-types";
import type { BusinessImportProvider, ImportProviderId } from "./types";

type Listing = { hosts: string[]; path: RegExp } | { subdomain: string };

export function createProvider(options: {
  id: ImportProviderId;
  listing: Listing;
  imageHosts: string[];
  parse: (html: string, url: URL) => BusinessImport | null;
  isSameListing?: (original: URL, next: URL) => boolean;
}): BusinessImportProvider {
  return {
    id: options.id,
    validateUrl(input) {
      try {
        const url = new URL(input);
        if (
          url.protocol !== "https:" ||
          url.port ||
          url.username ||
          url.password
        ) {
          return null;
        }

        const listing = options.listing;
        const valid =
          "hosts" in listing
            ? listing.hosts.includes(url.hostname.toLowerCase()) &&
              listing.path.test(url.pathname)
            : new RegExp(
                `^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.${listing.subdomain.replaceAll(".", "\\.")}$`,
                "i",
              ).test(url.hostname) && /^\/?$/.test(url.pathname);

        if (!valid) return null;

        url.search = "";
        url.hash = "";
        return url;
      } catch {
        return null;
      }
    },
    isSameListing:
      options.isSameListing ??
      ((original, next) =>
        next.hostname === original.hostname &&
        next.pathname.replace(/\/$/, "") ===
          original.pathname.replace(/\/$/, "")),
    isAllowedImage(url) {
      return (
        url.protocol === "https:" &&
        !url.port &&
        !url.username &&
        !url.password &&
        options.imageHosts.includes(url.hostname)
      );
    },
    parse(html, url) {
      const result = options.parse(html, url);
      if (!result) return null;

      return {
        ...result,
        country: result.country?.trim() || "US",
        currency: result.currency?.trim() || "USD",
      };
    },
  };
}
