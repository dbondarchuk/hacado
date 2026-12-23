import { executeBuilderAITool } from "@hacado/ai-builder-core";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEmailBuilderAIAdapter } from "../create-adapter";
import { buildEmailMechanicsPrompt } from "../prompts";

test("Avo reads current email rich text and proposes updates with variables", async () => {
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
        value: [
          {
            type: "paragraph",
            content: [{ text: "Old", marks: { bold: true } }],
          },
        ],
      },
      style: {},
    },
  } as any;

  const [loaded] = adapter.getBlocksByIds(document, ["text-1"]);
  assert.deepEqual((loaded!.data as any).props.value, [
    { type: "paragraph", content: [{ text: "Old", marks: { bold: true } }] },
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

  const prompt = buildEmailMechanicsPrompt();
  assert.match(prompt, /props\.value/);
  assert.match(prompt, /marks/);
  assert.match(prompt, /Never use Plate nodes/);

  const rejected = await adapter.validateOperations({
    document,
    operations: [
      {
        type: "set-block-data",
        value: {
          blockId: "text-1",
          data: {
            props: { value: [{ type: "p", children: [{ text: "old" }] }] },
          },
        },
      },
    ],
  } as any);

  assert.equal(rejected.valid, false);
});
