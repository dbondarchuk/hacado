import assert from "node:assert/strict";
import test from "node:test";
import { runBuilderAIChat } from "./api";

test("a failed builder result retains its validation explanation and structured issues", async (t) => {
  const failure = {
    conversationId: "conversation",
    status: "failed",
    text: "I couldn't apply those changes due to validation errors: props.text must be a string",
    validationIssues: [
      { path: "props.text", message: "Expected string", blockType: "Text" },
    ],
  };

  t.mock.method(
    globalThis,
    "fetch",
    async (_url: unknown, options?: RequestInit) => {
      assert.equal(
        new Headers(options?.headers).get("x-avo-request-id"),
        "request-id",
      );

      return new Response(
        `event: result\ndata: ${JSON.stringify(failure)}\n\n`,
        {
          headers: { "Content-Type": "text/event-stream" },
        },
      );
    },
  );

  const result = await runBuilderAIChat({
    builder: "page",
    document: { id: "root", type: "PageLayout", data: {} },
    documentRevision: "revision",
    selection: {
      builder: "page",
      documentRevision: "revision",
      selectionType: "document",
      selectedBlockIds: [],
      selectedBlockTypes: [],
    },
    message: "Update the text",
    requestId: "request-id",
  });

  assert.deepEqual(result, failure);
});
