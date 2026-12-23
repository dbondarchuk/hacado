import type { DocumentProposal } from "@hacado/ai-builder-core";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emailHasBlockingQualityIssue,
  emailNeedsQualityFix,
  emailQualityDiagnostics,
  hasHeadingOnlyEmailCopy,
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
      emailHasBlockingQualityIssue({
        builder: "email",
        task: "document_generation",
        message: "Create an appointment reminder email",
        documentSettings: { name: "Appointment reminder", subject: "Hi" },
        proposal: plain,
      }),
      false,
    );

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

  it("does not mistake a single wrapper for a designed layout", () => {
    const wrapped = opsProposal([
      { id: "c1", type: "Container" },
      { id: "h1", type: "Heading", text: "A heading" },
      { id: "t1", type: "Text", text: "Private message {{fields.name}}" },
    ]);

    const input = {
      builder: "email" as const,
      task: "document_generation" as const,
      message: "Create an email",
      documentSettings: { name: "Sample" },
      proposal: wrapped,
    };

    const diagnostics = emailQualityDiagnostics(input);

    assert.equal(isPlainTextHeavyEmailProposal(wrapped), true);
    assert.deepEqual(diagnostics.issues, ["plain_layout"]);
    assert.deepEqual(diagnostics.blockingIssues, []);
    assert.deepEqual(diagnostics.blockTypes, ["Container", "Heading", "Text"]);
    assert.equal(diagnostics.operationCount, 3);
    assert.doesNotMatch(
      JSON.stringify(diagnostics),
      /Private message|fields\.name/,
    );

    assert.equal(
      isPlainTextHeavyEmailProposal(
        opsProposal([
          { id: "c1", type: "Container" },
          { id: "c2", type: "Container" },
          { id: "t1", type: "Text" },
        ]),
      ),
      false,
    );
  });

  it("reports all applicable blocking problems", () => {
    const diagnostics = emailQualityDiagnostics({
      builder: "email",
      task: "document_generation",
      message: "Create an appointment reminder",
      documentSettings: { name: "" },
      proposal: textOnlyProposal("No variables"),
    });

    assert.deepEqual(diagnostics.issues, [
      "missing_name",
      "missing_appointment_variables",
      "plain_layout",
    ]);

    assert.deepEqual(diagnostics.blockingIssues, [
      "missing_name",
      "missing_appointment_variables",
    ]);
  });

  it("nudges heading-only body copy even when there is a button", () => {
    const proposal = opsProposal([
      { id: "h1", type: "Heading", text: "Welcome" },
      {
        id: "h2",
        type: "Heading",
        text: "Here is your appointment information",
      },
      { id: "b1", type: "Button" },
    ]);

    const input = {
      builder: "email" as const,
      task: "document_generation" as const,
      message: "Create an email",
      documentSettings: { name: "Example" },
      proposal,
    };

    assert.equal(hasHeadingOnlyEmailCopy(proposal), true);
    assert.deepEqual(emailQualityDiagnostics(input).issues, [
      "heading_only_copy",
    ]);

    assert.equal(emailHasBlockingQualityIssue(input), false);
    assert.equal(
      emailNeedsQualityFix({
        ...input,
        message: "Create an email using only headings",
      }),
      false,
    );

    assert.equal(
      hasHeadingOnlyEmailCopy(
        opsProposal([
          { id: "h1", type: "Heading" },
          { id: "h2", type: "Heading" },
          { id: "t1", type: "Text" },
          { id: "b1", type: "Button" },
        ]),
      ),
      false,
    );

    assert.equal(
      hasHeadingOnlyEmailCopy({
        ...proposal,
        operations: [
          {
            type: "set-block-data",
            value: {
              blockId: "existing",
              data: {
                props: { children: [{ type: "Heading" }, { type: "Heading" }] },
              },
            },
          },
        ],
      }),
      false,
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
      emailHasBlockingQualityIssue({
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
