import { pageHeaderSchema } from "@hacado/types/pages";
import assert from "node:assert/strict";
import { test } from "node:test";
import { demoFooter, demoHeader } from "./demo-chrome";

test("demo header and footer use the prospect's details and local paths", () => {
  const header = demoHeader("/sample", true);
  assert.equal(pageHeaderSchema.safeParse(header).success, true);
  assert.equal(header.showLogo, true);
  assert.deepEqual(
    header.menu.map((item) => "url" in item && item.url),
    ["/sample", "/sample/book"],
  );

  const footer = demoFooter({
    businessName: "Sample",
    industry: "hair-salon",
    services: [{ name: "Cut" }],
    email: "hello@example.com",
    address: {
      streetAddress: "123 Main St",
      addressLocality: "Toronto",
      addressRegion: "ON",
      addressCountry: "CA",
    },
  });

  assert.match(JSON.stringify(footer), /hello@example\.com/);
  assert.match(JSON.stringify(footer), /123 Main St/);
  assert.match(JSON.stringify(footer), /Toronto/);
  assert.doesNotMatch(JSON.stringify(footer), /instagram\.com|undefined/);
});
