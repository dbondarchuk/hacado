import type { InsightPreparation } from "@hacado/types/avo-insights";
import assert from "node:assert/strict";
import { it } from "node:test";
import { emailPreviewRevision } from "./email-preview-revision";

it("only changes the email preview revision when saved app materials change", () => {
  const preparation = (values: Partial<InsightPreparation>) =>
    ({
      _id: "link",
      asset: "app:payments:payment-link",
      revision: "revision",
      status: "ready",
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      ...values,
    }) as InsightPreparation;

  const email = preparation({ _id: "email", asset: "email" });
  const unsaved = preparation({});
  const saved = preparation({ result: { id: "payment-1" } });
  const initial = emailPreviewRevision([email, unsaved]);
  assert.equal(emailPreviewRevision([unsaved, email]), initial);
  assert.equal(
    emailPreviewRevision([email, preparation({ status: "preparing" })]),
    initial,
  );

  const withLink = emailPreviewRevision([email, saved]);
  assert.notEqual(withLink, initial);
  assert.equal(emailPreviewRevision([saved, email]), withLink);
  assert.notEqual(
    emailPreviewRevision([preparation({ result: { id: "payment-2" } })]),
    withLink,
  );

  assert.notEqual(
    emailPreviewRevision([
      preparation({
        result: { id: "payment-1" },
        updatedAt: new Date("2026-01-02T00:00:00Z"),
      }),
    ]),
    withLink,
  );
});
