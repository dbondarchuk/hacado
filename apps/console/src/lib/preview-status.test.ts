import assert from "node:assert/strict";
import { test } from "node:test";
import { hasUnpublishedDraft, previewStatus } from "./preview-status";
const snapshot = {
  businessName: "Example",
  industry: "hair-salon" as const,
  services: [{ name: "Cut", price: 60 }],
};

const services = [
  { _id: "00000000-0000-4000-8000-000000000001", name: "Cut", price: 60 },
];

const prospect = {
  businessName: snapshot.businessName,
  industry: snapshot.industry,
  _id: "id",
  createdAt: new Date(0),
  updatedAt: new Date(0),
  notes: "private",
};

const draft = { prospect: snapshot, settings: {}, home: {}, booking: {} };
test("preview status compares prospect and design but excludes payment", () => {
  assert.equal(
    previewStatus({ settings: {} }, prospect, services),
    "not-generated",
  );

  assert.equal(
    previewStatus({ settings: {}, draft }, prospect, services),
    "current",
  );

  assert.equal(
    previewStatus(
      { settings: { demoPayment: { mode: "full", currency: "USD" } }, draft },
      prospect,
      services,
    ),
    "current",
  );

  assert.equal(
    previewStatus({ settings: {}, draft }, prospect, [
      { ...services[0], price: 65 },
    ]),
    "outdated",
  );

  assert.equal(
    previewStatus(
      { settings: {}, draft, pendingImageChanges: true },
      prospect,
      services,
    ),
    "outdated",
  );
});

test("published status includes payment and page edits", () => {
  const demo = { settings: {}, draft, published: draft, active: true };
  assert.equal(hasUnpublishedDraft(demo), false);
  assert.equal(
    hasUnpublishedDraft({
      ...demo,
      draft: { ...draft, home: { changed: true } },
    }),
    true,
  );

  assert.equal(
    hasUnpublishedDraft({
      ...demo,
      settings: { demoPayment: { mode: "full", currency: "USD" } },
    }),
    true,
  );

  assert.equal(hasUnpublishedDraft({ ...demo, active: false }), false);
});
