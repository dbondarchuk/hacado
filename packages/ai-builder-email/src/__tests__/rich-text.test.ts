import { executeBuilderAITool } from "@hacado/ai-builder-core";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEmailBuilderAIAdapter } from "../create-adapter";
import { buildEmailMechanicsPrompt } from "../prompts";

test("Avo reads legacy email text and proposes rich-text updates with variables", async () => {
  const adapter = createEmailBuilderAIAdapter();
  const [schema] = await adapter.getBlockSchemas({ blockTypes: ["Text"] });
  const schemaJson = JSON.stringify(schema?.schema);
  assert.match(schemaJson, /paragraph/);
  assert.match(schemaJson, /marks/);
  assert.doesNotMatch(schemaJson, /aiLegacyOnly|Plate nodes/);
  const document = {
    id: "text-1",
    type: "Text",
    data: {
      props: {
        value: [{ type: "p", children: [{ text: "Old", bold: true }] }],
      },
      style: {},
    },
  } as any;

  const [loaded] = adapter.getBlocksByIds(document, ["text-1"]);
  assert.deepEqual((loaded!.data as any).props.value, [
    { type: "paragraph", content: [{ text: "Old", marks: { bold: true } }] },
  ]);

  assert.equal(document.data.props.value[0].type, "p");
  const markdownDocument = {
    ...document,
    data: {
      ...document.data,
      props: {
        value: [{ type: "p", children: [{ text: "**{{fields.name}}**" }] }],
      },
    },
  };

  const [markdownLoaded] = adapter.getBlocksByIds(markdownDocument, ["text-1"]);
  assert.deepEqual((markdownLoaded!.data as any).props.value, [
    {
      type: "paragraph",
      content: [{ text: "{{fields.name}}", marks: { bold: true } }],
    },
  ]);

  const result = (await executeBuilderAITool(
    "proposeDocumentOperations",
    {
      operations: [
        {
          type: "set-block-data",
          value: {
            blockId: "text-1",
            data: { props: { value: "Hello **{{fields.name}}**" } },
          },
        },
      ],
      summary: "Update text",
    },
    {
      adapter,
      document,
      selection: {
        builder: "email",
        documentRevision: "rev",
        selectionType: "block",
        selectedBlockIds: ["text-1"],
        selectedBlockTypes: ["Text"],
      },
    },
  )) as any;

  assert.equal(result.validation.valid, true);
  assert.deepEqual(result.proposal.operations[0].value.data.props.value, [
    {
      type: "paragraph",
      content: [
        { text: "Hello " },
        { text: "{{fields.name}}", marks: { bold: true } },
      ],
    },
  ]);

  assert.doesNotMatch(buildEmailMechanicsPrompt(), /MUST be Plate/);
});
