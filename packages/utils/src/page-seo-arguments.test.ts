import assert from "node:assert/strict";
import test from "node:test";
import {
  resolvePageSeoArguments,
  websiteSeoArguments,
} from "./page-seo-arguments";

const brand = {
  title: "My site",
  description: "Site description",
  keywords: "local, beauty",
};

test("resolves website and other page fields alongside app arguments", () => {
  const page = {
    title: "{{postTitle}} | {{websiteTitle}}",
    description: "{{title}}: {{websiteDescription}}",
    keywords: "{{postTags}}, {{websiteKeywords}}",
  };

  assert.deepEqual(
    resolvePageSeoArguments(page, brand, {
      postTitle: "Hello",
      postTags: "news",
    }),
    {
      pageTitle: "Hello | My site",
      pageDescription: "Hello | My site: Site description",
      pageKeywords: "news, local, beauty",
    },
  );

  assert.equal(websiteSeoArguments(brand).websiteTitle, "My site");
});

test("self references and cycles resolve without recursion", () => {
  assert.deepEqual(
    resolvePageSeoArguments(
      {
        title: "A{{title}} {{description}}",
        description: "B{{title}}",
        keywords: "{{keywords}}C",
      },
      brand,
    ),
    {
      pageTitle: "A B",
      pageDescription: "B",
      pageKeywords: "C",
    },
  );
});

test("reserved page and website variables take precedence over app arguments", () => {
  const values = resolvePageSeoArguments(
    {
      title: "{{websiteTitle}}",
      description: "{{title}}",
      keywords: "{{websiteKeywords}}",
    },
    brand,
    { websiteTitle: "Wrong", title: "Wrong", websiteKeywords: "Wrong" },
  );

  assert.deepEqual(values, {
    pageTitle: "My site",
    pageDescription: "My site",
    pageKeywords: "local, beauty",
  });
});
