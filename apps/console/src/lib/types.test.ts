import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  prospectDemoBriefSchema,
  prospectDemoSlugSchema,
  prospectInternalLinksSchema,
} from "./types";

describe("prospect demo input", () => {
  it("accepts a brief without invented optional details", () => {
    const result = prospectDemoBriefSchema.parse({
      businessName: "Example",
      industryTemplate: "salon",
      services: [{ name: "Cut" }],
    });

    assert.equal(result.email, undefined);
    assert.equal(result.services[0].price, undefined);
  });

  it("accepts optional business context and preserves supplied testimonials", () => {
    const brief = prospectDemoBriefSchema.parse({
      businessName: "Example",
      industryTemplate: "salon",
      services: [{ name: "Cut" }],
      businessDescription: "  A local studio  ",
      targetAudience: "Adults",
      specialties: "Color",
      locationDetails: "Downtown",
      brandPersonality: "Warm",
      testimonials: "A real quote - Alex",
    });

    assert.equal(brief.businessDescription, "A local studio");
    assert.equal(brief.testimonials, "A real quote - Alex");
    assert.equal(
      prospectDemoBriefSchema.safeParse({
        ...brief,
        testimonials: "x".repeat(4001),
      }).success,
      false,
    );
  });

  it("accepts optional service groups and limits their length", () => {
    const brief = {
      businessName: "Example",
      industryTemplate: "salon",
      services: [
        { name: "Cut", group: "  Hair care  " },
        { name: "Consultation" },
      ],
    };

    const result = prospectDemoBriefSchema.parse(brief);
    assert.equal(result.services[0].group, "Hair care");
    assert.equal(result.services[1].group, undefined);
    assert.equal(
      prospectDemoBriefSchema.safeParse({
        ...brief,
        services: [{ name: "Cut", group: "x".repeat(121) }],
      }).success,
      false,
    );
  });

  it("validates simulated payment modes and currency", () => {
    const brief = {
      businessName: "Example",
      industryTemplate: "salon",
      services: [{ name: "Cut" }],
    };

    for (const demoPayment of [
      { mode: "full", currency: "USD" },
      { mode: "percentage", currency: "CAD", amount: 25 },
      { mode: "fixed", currency: "EUR", amount: 20 },
    ]) {
      assert.equal(
        prospectDemoBriefSchema.safeParse({ ...brief, demoPayment }).success,
        true,
      );
    }

    for (const demoPayment of [
      { mode: "percentage", currency: "USD", amount: 101 },
      { mode: "fixed", currency: "USD", amount: 0 },
      { mode: "full", currency: "invalid" },
      { mode: "percentage", currency: "USD" },
    ]) {
      assert.equal(
        prospectDemoBriefSchema.safeParse({ ...brief, demoPayment }).success,
        false,
      );
    }

    assert.equal(prospectDemoBriefSchema.safeParse(brief).success, true);
  });

  it("rejects invalid slugs, colors, and empty services", () => {
    assert.equal(prospectDemoSlugSchema.safeParse("console").success, false);
    assert.equal(
      prospectDemoSlugSchema.safeParse("acme.example").success,
      false,
    );

    assert.equal(
      prospectDemoBriefSchema.safeParse({
        businessName: "X",
        industryTemplate: "salon",
        primaryColor: "red",
        services: [],
      }).success,
      false,
    );
  });

  it("validates brand fonts and unique color overrides", () => {
    const brief = {
      businessName: "Example",
      industryTemplate: "salon",
      services: [{ name: "Cut" }],
    };

    const styling = {
      colors: [
        { type: "primary", value: "#abc" },
        { type: "background", value: "#ffffff" },
      ],
      fonts: { primary: "Inter", secondary: "Playfair Display" },
    };

    assert.equal(
      prospectDemoBriefSchema.safeParse({ ...brief, styling }).success,
      true,
    );

    assert.equal(
      prospectDemoBriefSchema.safeParse({
        ...brief,
        styling: { ...styling, colors: [styling.colors[0], styling.colors[0]] },
      }).success,
      false,
    );

    assert.equal(
      prospectDemoBriefSchema.safeParse({
        ...brief,
        styling: { ...styling, fonts: { primary: "Not a real font" } },
      }).success,
      false,
    );
  });

  it("accepts optional internal links and rejects non-web URLs", () => {
    assert.deepEqual(
      prospectInternalLinksSchema.parse({
        instagramUrl: "https://instagram.com/example",
        websiteUrl: "",
        bookingUrl: "http://example.com/book",
      }),
      {
        instagramUrl: "https://instagram.com/example",
        websiteUrl: "",
        bookingUrl: "http://example.com/book",
      },
    );

    assert.equal(
      prospectInternalLinksSchema.safeParse({
        websiteUrl: "javascript:alert(1)",
      }).success,
      false,
    );

    assert.equal(
      prospectInternalLinksSchema.safeParse({ bookingUrl: "not a url" })
        .success,
      false,
    );
  });
});
