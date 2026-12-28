import type { PageSeoArguments } from "@hacado/types/apps";
import type { BrandConfiguration } from "@hacado/types/configuration/brand";
import type { Page } from "@hacado/types/pages";
import { resolvePageSeoArguments } from "@hacado/utils/page-seo-arguments";
import { customerPageUrl } from "@hacado/utils/website";

export function canonicalPageUrl(websiteUrl: string, segments?: string[]) {
  const path = segments?.map(encodeURIComponent).join("/");
  return customerPageUrl(websiteUrl, path);
}

export function seoArgString(
  seoArgs: PageSeoArguments,
  key: string,
): string | undefined {
  const value = seoArgs[key];
  if (typeof value !== "string") return undefined;

  const trimmed = value.trim();
  return trimmed || undefined;
}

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

export function resolvePageSeoFields(
  page: Page,
  brand: BrandConfiguration,
  seoArgs: PageSeoArguments,
  websiteUrl: string,
) {
  const { pageTitle, pageDescription, pageKeywords } = resolvePageSeoArguments(
    page,
    brand,
    seoArgs,
  );

  const title = page.doNotCombine?.title
    ? pageTitle
    : [pageTitle, brand.title].filter((x) => !!x).join(" | ");

  const description = page.doNotCombine?.description
    ? pageDescription
    : [pageDescription, brand.description].filter((x) => !!x).join("\n");

  const keywords = page.doNotCombine?.keywords
    ? pageKeywords
    : [brand.keywords, pageKeywords].filter((x) => !!x).join(", ");

  const pageFeaturedImage = page.featuredImage?.trim();
  const featuredImage = pageFeaturedImage
    ? toAbsoluteWebsiteUrl(websiteUrl, pageFeaturedImage)
    : seoArgString(seoArgs, "featuredImage");

  return {
    pageTitle,
    pageDescription,
    pageKeywords,
    title,
    description,
    keywords,
    featuredImage,
  };
}

export function resolvePublicPageSeoFields(
  chrome:
    | {
        title?: string;
        description?: string;
        keywords?: string;
      }
    | undefined,
  brand: BrandConfiguration,
  fallbackTitle: string,
) {
  const pageTitle = chrome?.title?.trim() || fallbackTitle;
  const pageDescription = chrome?.description?.trim();
  const pageKeywords = chrome?.keywords?.trim();

  return {
    title: [pageTitle, brand.title].filter((x) => !!x).join(" | "),
    description: [pageDescription, brand.description]
      .filter((x) => !!x)
      .join("\n"),
    keywords: [brand.keywords, pageKeywords].filter((x) => !!x).join(", "),
  };
}
