import assert from "node:assert/strict";
import test from "node:test";
import { formSchemaBase } from "../models";
import {
  formatFormSchemaIssues,
  parseFormAiProposalText,
  validateMergedForm,
} from "./schema";

const validField = {
  type: "oneLine" as const,
  name: "notes",
  label: "Notes",
  data: { maxLength: 64 },
};

test("parseFormAiProposalText reads fenced JSON", () => {
  const proposal = parseFormAiProposalText(
    [
      "```json",
      JSON.stringify({ name: "Intake", summary: "I drafted the form." }),
      "```",
    ].join("\n"),
  );

  assert.equal(proposal.name, "Intake");
  assert.equal(proposal.summary, "I drafted the form.");
});

test("parseFormAiProposalText reads a JSON object wrapped in prose", () => {
  const proposal = parseFormAiProposalText(
    'Done.\n{"name":"Waiver","summary":"I named the form."}',
  );

  assert.equal(proposal.name, "Waiver");
});

test("parseFormAiProposalText rejects text without JSON", () => {
  assert.throws(
    () => parseFormAiProposalText("no json here"),
    /forms_ai_invalid_json/,
  );
});

test("validateMergedForm accepts a complete form", () => {
  const result = validateMergedForm(
    {},
    {
      name: "Intake",
      fields: [validField],
      summary: "I drafted the intake form.",
    },
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.form.name, "Intake");
    assert.equal(result.form.fields.length, 1);
  }
});

test("validateMergedForm keeps draft fields when the proposal omits them", () => {
  const result = validateMergedForm(
    {
      name: "Intake",
      fields: [validField],
    },
    { name: "Client intake" },
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.form.name, "Client intake");
    assert.equal(result.form.fields[0]?.label, "Notes");
  }
});

test("validateMergedForm rejects an invalid field name", () => {
  const result = validateMergedForm(
    {},
    {
      name: "Intake",
      fields: [{ ...validField, name: "1bad" }],
    },
  );

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.issues, /name/i);
  }
});

test("formSchemaBase rejects a description that is too short", () => {
  const parsed = formSchemaBase.safeParse({
    name: "Intake",
    fields: [{ ...validField, description: "Too short" }],
  });

  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.match(formatFormSchemaIssues(parsed.error), /description/);
  }
});
