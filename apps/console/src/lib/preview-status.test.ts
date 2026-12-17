import assert from "node:assert/strict";
import { test } from "node:test";
import { hasUnpublishedDraft, previewStatus } from "./preview-status";

test("preview status reflects saved generation inputs, not payment-only changes", () => {
  const brief = {
    businessName: "Example",
    industryTemplate: "salon",
    services: [{ name: "Cut", price: 60 }],
  };

  const draft = { brief, home: {}, booking: {} };
  assert.equal(previewStatus({ brief }), "not-generated");
  assert.equal(previewStatus({ brief, draft }), "current");
  assert.equal(
    previewStatus({
      brief: { ...brief, demoPayment: { mode: "full", currency: "USD" } },
      draft,
    }),
    "current",
  );

  assert.equal(
    previewStatus({
      brief: { ...brief, phone: "", styling: { colors: [], fonts: {} } },
      draft,
    }),
    "current",
  );

  assert.equal(
    previewStatus({
      brief: { ...brief, services: [{ name: "Cut", price: 65 }] },
      draft,
    }),
    "outdated",
  );

  assert.equal(
    previewStatus({ brief, draft, pendingImageChanges: true }),
    "outdated",
  );

  assert.equal(
    previewStatus({ brief, draft, pendingImageChanges: false }),
    "current",
  );
});

test("unpublished status compares the current preview with the live site", () => {
  const brief = {
    businessName: "Example",
    industryTemplate: "salon",
    services: [{ name: "Cut", price: 60 }],
  };

  const published = { brief, home: { title: "Hello" }, booking: {} };
  const demo = { brief, draft: published, published, active: true };
  assert.equal(hasUnpublishedDraft(demo), false);
  assert.equal(
    hasUnpublishedDraft({
      ...demo,
      draft: { ...published, home: { title: "Updated" } },
    }),
    true,
  );

  assert.equal(
    hasUnpublishedDraft({
      ...demo,
      brief: { ...brief, demoPayment: { mode: "full", currency: "USD" } },
    }),
    true,
  );

  assert.equal(
    hasUnpublishedDraft({
      ...demo,
      active: false,
      draft: { ...published, booking: { updated: true } },
    }),
    false,
  );

  assert.equal(hasUnpublishedDraft({ ...demo, published: undefined }), false);
  assert.equal(hasUnpublishedDraft({ ...demo, draft: undefined }), false);
  const withPayment = {
    ...brief,
    demoPayment: { mode: "full" as const, currency: "USD" as const },
  };

  assert.equal(
    hasUnpublishedDraft({
      ...demo,
      brief: withPayment,
      published: { ...published, brief: withPayment },
    }),
    false,
  );
});
