import type { BrandConfiguration } from "@hacado/types/configuration/brand";
import { template } from "./string";

/** App-provided SEO args that are not route params, for page body Mustache. */
export function pageBodyArgumentsFromSeoArgs(
  seoArgs: Record<string, unknown>,
  routeParams: Record<string, string>,
) {
  return Object.fromEntries(
    Object.entries(seoArgs).filter(([key]) => !(key in routeParams)),
  );
}

/** Website-wide SEO values available to page metadata templates. */
export function websiteSeoArguments(
  brand: Pick<BrandConfiguration, "title" | "description" | "keywords">,
) {
  return {
    websiteTitle: brand.title ?? "",
    websiteDescription: brand.description ?? "",
    websiteKeywords: brand.keywords ?? "",
  };
}

/** Resolve page fields once each; a reference to a field already being resolved is empty. */
export function resolvePageSeoArguments(
  page: { title: string; description: string; keywords: string },
  brand: Pick<BrandConfiguration, "title" | "description" | "keywords">,
  additionalArguments: Record<string, unknown> = {},
) {
  const fields = {
    title: page.title,
    description: page.description,
    keywords: page.keywords,
  };

  type Key = keyof typeof fields;
  const active = new Set<Key>();
  const resolved = new Map<Key, string>();
  const args: Record<string, unknown> = {
    ...additionalArguments,
    ...websiteSeoArguments(brand),
  };

  function resolve(key: Key): string {
    if (active.has(key)) return "";

    const cached = resolved.get(key);
    if (cached !== undefined) return cached;

    active.add(key);
    try {
      const value = template(fields[key] ?? "", args, true);
      resolved.set(key, value);
      return value;
    } finally {
      active.delete(key);
    }
  }

  for (const key of Object.keys(fields) as Key[]) {
    Object.defineProperty(args, key, {
      enumerable: true,
      get: () => resolve(key),
    });
  }

  return {
    pageTitle: resolve("title"),
    pageDescription: resolve("description"),
    pageKeywords: resolve("keywords"),
  };
}
