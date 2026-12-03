import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeAskUser, parseAskUserArgs } from "../ask-user";

describe("askUser", () => {
  it("parses valid askUser args", () => {
    const parsed = parseAskUserArgs({
      question: "What tone?",
      reason: "Need preference",
      required: false,
      kind: "preference",
      options: [{ label: "Warm", value: "warm" }],
    });

    assert.equal(parsed?.question, "What tone?");
    assert.equal(parsed?.kind, "preference");
    assert.equal(parsed?.options?.[0]?.value, "warm");
  });

  it("rejects invalid kind", () => {
    assert.equal(
      parseAskUserArgs({
        question: "Q",
        reason: "R",
        required: true,
        kind: "other",
      }),
      null,
    );
  });

  it("executeAskUser returns structured pause payload", () => {
    const result = executeAskUser({
      question: "Confirm publish?",
      reason: "User must confirm",
      required: true,
      kind: "confirmation",
    });

    assert.equal(result.askUser?.question, "Confirm publish?");
    assert.equal(result.error, undefined);
  });

  it("parses giftCardDesign input kind", () => {
    const parsed = parseAskUserArgs({
      question: "Which design?",
      reason: "Studio sale needs a design",
      required: true,
      kind: "clarification",
      input: {
        kind: "giftCardDesign",
        name: "designId",
        label: "Design",
        required: true,
      },
    });

    assert.equal(parsed?.input?.kind, "giftCardDesign");
    assert.equal(parsed?.input?.name, "designId");
  });

  it("parses textarea input kind", () => {
    const parsed = parseAskUserArgs({
      question: "What should the form say?",
      reason: "Several optional fields were not provided",
      required: false,
      kind: "clarification",
      input: {
        kind: "textarea",
        name: "details",
        label: "Details",
      },
    });

    assert.equal(parsed?.input?.kind, "textarea");
    assert.equal(parsed?.input?.name, "details");
  });

  it("parses emailTemplate input kind", () => {
    const parsed = parseAskUserArgs({
      question: "Which email template?",
      reason: "Need a template for the email",
      required: true,
      kind: "clarification",
      input: {
        kind: "emailTemplate",
        name: "templateId",
        label: "Template",
        required: true,
      },
    });

    assert.equal(parsed?.input?.kind, "emailTemplate");
    assert.equal(parsed?.input?.name, "templateId");
  });

  it("parses promoCode input kind", () => {
    const parsed = parseAskUserArgs({
      question: "Which promo code?",
      reason: "Need the promotion for the email",
      required: true,
      kind: "clarification",
      input: {
        kind: "promoCode",
        name: "promoCode",
        label: "Promo code",
        required: true,
      },
    });

    assert.equal(parsed?.input?.kind, "promoCode");
    assert.equal(parsed?.input?.name, "promoCode");
  });

  it("parses syncedPayment input kind", () => {
    const parsed = parseAskUserArgs({
      question: "Which payment?",
      reason: "Several matched",
      required: true,
      kind: "clarification",
      input: {
        kind: "syncedPayment",
        name: "syncedPaymentId",
        label: "Synced payment",
      },
    });

    assert.equal(parsed?.input?.kind, "syncedPayment");
    assert.equal(parsed?.input?.name, "syncedPaymentId");
  });
});
