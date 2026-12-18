import assert from "node:assert/strict";
import { test } from "node:test";
import {
  prospectBusinessSchema,
  prospectDemoSettingsSchema,
  prospectDemoSlugSchema,
  prospectInputSchema,
  prospectOutreachSchema,
  prospectPatchSchema,
  prospectSiteSchema,
} from "./types";

test("prospect fields and private links are validated at the top level", () => {
  const result = prospectInputSchema.parse({
    businessName: " Studio ",
    current_booking_method: "Instagram DMs",
    google_maps_url: "https://maps.google.com/example",
    instagram_url: "https://instagram.com/example",
    website_url: "https://example.com",
    booking_url: "https://example.com/book",
    rating: 4.5,
    address: {
      streetAddress: "123 Main",
      addressLocality: "Toronto",
      addressRegion: "ON",
      postalCode: "M5V 1A1",
      addressCountry: "CA",
    },
    industry: "hair-salon",
  });

  assert.equal(result.businessName, "Studio");
  assert.equal(result.address?.addressCountry, "CA");
  assert.equal(prospectBusinessSchema.safeParse(result).success, true);
  assert.equal("city" in prospectBusinessSchema.shape, false);
  assert.equal("services" in prospectBusinessSchema.shape, false);
  assert.deepEqual(Object.keys(prospectOutreachSchema.shape).sort(), [
    "message",
    "notes",
    "opener_variant",
  ]);

  assert.equal(
    prospectPatchSchema.safeParse({ website_url: "javascript:alert(1)" })
      .success,
    false,
  );

  assert.equal(
    prospectPatchSchema.safeParse({ address: { addressCountry: "invalid" } })
      .success,
    false,
  );

  assert.equal(prospectPatchSchema.safeParse({ rating: 5.1 }).success, false);
  assert.equal(
    prospectPatchSchema.safeParse({ status: "replied" }).success,
    true,
  );

  assert.equal(
    prospectPatchSchema.safeParse({ status: "invalid" }).success,
    false,
  );

  const site = prospectSiteSchema.parse({
    ...result,
    services: [{ name: "Cut", group: " Hair " }],
    notes: "Private",
    message: "Private",
    status: "messaged",
    instagram_url: "https://instagram.com/example",
  });

  assert.equal("notes" in site, false);
  assert.equal("status" in site, false);
  assert.equal("instagram_url" in site, false);
  assert.equal("city" in site, false);
  assert.equal(site.services[0].group, "Hair");
  assert.equal("rating" in site, false);
  assert.equal("current_booking_method" in site, false);
});

test("demo settings and site requirements are independently validated", () => {
  assert.equal(
    prospectInputSchema.safeParse({
      businessName: "X",
      industry: "not-an-industry",
    }).success,
    false,
  );

  assert.equal(prospectDemoSlugSchema.safeParse("console").success, false);
  assert.equal(
    prospectSiteSchema.safeParse({
      businessName: "X",
      industry: "hair-salon",
      services: [],
    }).success,
    false,
  );

  assert.equal(
    prospectDemoSettingsSchema.safeParse({
      demoPayment: { mode: "percentage", currency: "USD", amount: 25 },
    }).success,
    true,
  );

  assert.equal(
    prospectDemoSettingsSchema.safeParse({
      demoPayment: { mode: "percentage", currency: "USD", amount: 101 },
    }).success,
    false,
  );

  assert.equal(
    prospectDemoSettingsSchema.safeParse({
      styling: { colors: [{ type: "primary", value: "red" }] },
    }).success,
    false,
  );

  assert.equal(
    prospectDemoSettingsSchema.safeParse({ businessName: "Wrong record" })
      .success,
    false,
  );
});
