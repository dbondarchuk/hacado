import type { DocumentProposal } from "@hacado/ai-builder-core";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emailNeedsQualityFix,
  isPlainTextHeavyEmailProposal,
  looksLikeEmailBodyCreate,
  looksLikeSubjectOnlyAsk,
  proposalContainsMustache,
} from "../email-quality";

const opsProposal = (
  blocks: Array<{ id: string; type: string; text?: string }>,
): DocumentProposal => ({
  documentRevision: "rev",
  operations: blocks.map((block, index) => ({
    type: "add-block",
    value: {
      block: {
        id: block.id,
        type: block.type,
        data:
          block.type === "Text"
            ? {
                props: {
                  value: [
                    {
                      type: "p",
                      children: [{ text: block.text ?? "Hello" }],
                    },
                  ],
                },
              }
            : block.type === "Heading"
              ? { props: { text: block.text ?? "Title" } }
              : block.type === "Button"
                ? {
                    props: {
                      text: "Manage",
                      url: "{{manageLink}}",
                    },
                  }
                : { props: {} },
      },
      parentBlockId: "root",
      index: index === blocks.length - 1 ? "last" : index,
    },
  })),
  summary: "test",
});

const textOnlyProposal = (text: string): DocumentProposal =>
  opsProposal([{ id: "t1", type: "Text", text }]);

describe("email quality gate", () => {
  it("detects subject-only vs body create asks", () => {
    assert.equal(looksLikeSubjectOnlyAsk("Change the subject"), true);
    assert.equal(looksLikeEmailBodyCreate("Create appointment reminder"), true);
  });

  it("allows subject-only settings with no body", () => {
    assert.equal(
      emailNeedsQualityFix({
        builder: "email",
        task: "document_generation",
        message: "Update the subject line",
        documentSettings: { name: "", subject: "" },
        proposal: undefined,
      }),
      false,
    );
  });

  it("requires body ops and empty name for appointment reminder creates", () => {
    assert.equal(
      emailNeedsQualityFix({
        builder: "email",
        task: "document_generation",
        message: "Create an appointment reminder email",
        documentSettings: { name: "", subject: "" },
        proposal: undefined,
      }),
      true,
    );
  });

  it("rejects settings-only completion for body creates classified as editing", () => {
    assert.equal(
      emailNeedsQualityFix({
        builder: "email",
        task: "document_editing",
        message: "Make a birthday email with 20% off and a booking button",
        documentSettings: { subject: "" },
        proposal: undefined,
        settingsProposal: {
          summary: "Set birthday promotion email name and subject",
          settings: {
            name: "Birthday 20% Offer",
            subject: "Happy birthday! Enjoy 20% off",
          },
        },
      }),
      true,
    );
  });

  it("nudges appointment bodies that omit Mustache", () => {
    assert.equal(proposalContainsMustache(textOnlyProposal("Hello")), false);
    assert.equal(
      emailNeedsQualityFix({
        builder: "email",
        task: "document_generation",
        message: "Create an appointment reminder email",
        documentSettings: { name: "Appointment reminder", subject: "Hi" },
        proposal: textOnlyProposal("Hello friend"),
      }),
      true,
    );
  });

  it("nudges plain Heading+Text creates without CTA/layout", () => {
    const plain = opsProposal([
      { id: "h1", type: "Heading", text: "Reminder" },
      { id: "t1", type: "Text", text: "See you soon {{fields.name}}" },
    ]);

    assert.equal(isPlainTextHeavyEmailProposal(plain), true);
    assert.equal(
      emailNeedsQualityFix({
        builder: "email",
        task: "document_generation",
        message: "Create an appointment reminder email",
        documentSettings: { name: "Appointment reminder", subject: "Hi" },
        proposal: plain,
      }),
      true,
    );
  });

  it("requires a reusable customer placeholder in direct email bodies", () => {
    const input = {
      builder: "email" as const,
      task: "document_generation" as const,
      message: "Prepare an outstanding balance reminder",
      documentSettings: { name: "Balance reminder" },
      directCustomerMessage: true,
      requireCustomerPlaceholder: true,
    };

    assert.equal(emailNeedsQualityFix({ ...input, proposal: undefined }), true);
    assert.equal(
      emailNeedsQualityFix({
        ...input,
        proposal: textOnlyProposal("Hello Sam, your balance is $20."),
      }),
      true,
    );

    assert.equal(
      emailNeedsQualityFix({
        ...input,
        proposal: textOnlyProposal("Hello {{customer.name}}"),
      }),
      false,
    );

    assert.equal(
      emailNeedsQualityFix({
        ...input,
        directCustomerMessage: false,
        proposal: textOnlyProposal("Hello Sam, your balance is $20."),
      }),
      true,
    );
  });

  it("requires code and remaining balance placeholders in gift-card reminders", () => {
    const input = {
      builder: "email" as const,
      task: "document_generation" as const,
      message: "Gift card reminder",
      documentSettings: { name: "Gift card" },
      directCustomerMessage: true,
      requireCustomerPlaceholder: true,
      requireGiftCardDetails: true,
    };

    assert.equal(
      emailNeedsQualityFix({
        ...input,
        proposal: textOnlyProposal(
          "Hello {{customer.name}}. {{giftCard.code}}",
        ),
      }),
      true,
    );

    assert.equal(
      emailNeedsQualityFix({
        ...input,
        proposal: textOnlyProposal(
          "Hello {{customer.name}}. {{giftCard.code}}: {{giftCard.amountLeftFormatted}}",
        ),
      }),
      false,
    );
  });

  it("accepts richer layouts with a Button CTA", () => {
    const rich = opsProposal([
      { id: "h1", type: "Heading", text: "Reminder" },
      { id: "t1", type: "Text", text: "See you soon {{fields.name}}" },
      { id: "b1", type: "Button" },
    ]);

    assert.equal(isPlainTextHeavyEmailProposal(rich), false);
    assert.equal(
      emailNeedsQualityFix({
        builder: "email",
        task: "document_generation",
        message: "Create an appointment reminder email",
        documentSettings: { name: "Appointment reminder", subject: "Hi" },
        proposal: rich,
      }),
      false,
    );
  });

  it("does not gate page builder", () => {
    assert.equal(
      emailNeedsQualityFix({
        builder: "page",
        task: "document_generation",
        message: "Create an appointment reminder email",
        documentSettings: { name: "", subject: "" },
        proposal: undefined,
      }),
      false,
    );
  });
});
