import assert from "node:assert/strict";
import test from "node:test";
import { buildPages } from "./index";
import { faqJsonLd } from "./json-ld";

function schemas(value: unknown): Record<string, any>[] {
  if (Array.isArray(value)) return value.flatMap(schemas);
  if (!value || typeof value !== "object") return [];

  const object = value as Record<string, any>;
  if (object.type === "CustomHTML") {
    const html = object.data?.props?.html as string | undefined;
    const match = html?.match(
      /^<script type="application\/ld\+json">(.*)<\/script>$/s,
    );
    if (match) return [JSON.parse(match[1]!)];
  }

  return Object.values(object).flatMap(schemas);
}

test("marketing pages emit appropriate structured data", () => {
  const pages = buildPages();
  const get = (slug: string) => {
    const page = pages.find((entry) => entry.slug === slug);
    assert.ok(page, `missing ${slug}`);
    return schemas(page.content);
  };
  const types = (slug: string) => get(slug).map((schema) => schema["@type"]);

  assert.deepEqual(types("home").filter(Boolean).sort(), [
    "FAQPage",
    "SoftwareApplication",
    "WebPage",
  ]);
  const graph = get("home").find((schema) => schema["@graph"])!["@graph"];
  const organization = graph.find(
    (item: any) => item["@type"] === "Organization",
  );
  const website = graph.find((item: any) => item["@type"] === "WebSite");
  assert.equal(organization.contactPoint.email, "support@hacado.com");
  assert.equal(website.publisher["@id"], organization["@id"]);
  assert.equal(
    get("home").find((item) => item["@type"] === "SoftwareApplication")!
      .provider["@id"],
    organization["@id"],
  );
  for (const slug of [
    "pricing",
    "features/scheduling",
    "use-cases/nail-artists",
    "compare/fresha",
  ]) {
    assert.deepEqual(types(slug).sort(), [
      "BreadcrumbList",
      "FAQPage",
      "WebPage",
    ]);
    const data = get(slug);
    const page = data.find((item) => item["@type"] === "WebPage")!;
    const trail = data.find((item) => item["@type"] === "BreadcrumbList")!;
    assert.equal(page.isPartOf["@id"], website["@id"]);
    assert.equal(page.breadcrumb["@id"], trail["@id"]);
  }

  const breadcrumb = get("features/scheduling").find(
    (item) => item["@type"] === "BreadcrumbList",
  )!;
  assert.deepEqual(
    breadcrumb.itemListElement.map((item: any) => item.item),
    [
      "https://hacado.com/",
      "https://hacado.com/features",
      "https://hacado.com/features/scheduling",
    ],
  );
  assert.deepEqual(types("features/revenue-tools"), []);
  assert.deepEqual(types("404"), []);
});

test("JSON-LD escapes script-breaking content and preserves FAQ text", () => {
  const faq = { q: "Can I use </script>?", a: "Yes <always> & safely." };
  const block = faqJsonLd([faq]);
  const html = (block.data.props as { html: string }).html;
  assert.ok(html.includes("\\u003c/script>"));
  assert.equal((html.match(/<\/script>/g) ?? []).length, 1);
  assert.equal(schemas(block)[0]!.mainEntity[0].name, faq.q);
  assert.equal(schemas(block)[0]!.mainEntity[0].acceptedAnswer.text, faq.a);
});
