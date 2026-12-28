import type { BrandConfiguration } from "@hacado/types/configuration/brand";
import type { Page } from "@hacado/types/pages";
import assert from "node:assert/strict";
import test from "node:test";
import {
  resolvePageSeoFields,
  resolvePublicPageSeoFields,
} from "./page-seo-fields";

const brand = {
  title: "Website",
  description: "Website description",
  keywords: "website, keywords",
} as BrandConfiguration;

test("renders page and website variables in metadata without changing combine rules", () => {
  const page = {
    title: "{{postTitle}}",
    description: "{{title}} at {{websiteTitle}}",
    keywords: "{{postTags}}, {{websiteKeywords}}",
    doNotCombine: { description: true, keywords: true },
  } as Page;

  const result = resolvePageSeoFields(
    page,
    brand,
    { postTitle: "A post", postTags: "news, updates" },
    "https://example.com",
  );

  assert.equal(result.title, "A post | Website");
  assert.equal(result.description, "A post at Website");
  assert.equal(result.keywords, "news, updates, website, keywords");
});

test("puts the page description first when combining descriptions", () => {
  const page = {
    title: "Page",
    description: "Page description",
    keywords: "page",
  } as Page;

  assert.equal(
    resolvePageSeoFields(page, brand, {}, "https://example.com").description,
    "Page description\nWebsite description",
  );

  assert.equal(
    resolvePublicPageSeoFields({ description: "App description" }, brand, "App")
      .description,
    "App description\nWebsite description",
  );
});
