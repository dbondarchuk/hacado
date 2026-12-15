import assert from "node:assert/strict";
import { test } from "node:test";
import {
  splitInstructionsAndMessages,
  withImageAttachments,
} from "../provider/messages";

test("image attachments are scoped to one generation and leave chat messages text-only", () => {
  const history = [
    { role: "system" as const, content: "Instructions" },
    { role: "user" as const, content: "Analyze this" },
  ];

  const converted = splitInstructionsAndMessages(history);
  const withImages = withImageAttachments(converted.messages, [
    { type: "image", data: new Uint8Array([1, 2, 3]), mediaType: "image/png" },
  ]);

  assert.equal(converted.instructions, "Instructions");
  assert.equal(history[1].content, "Analyze this");
  assert.equal(converted.messages[0].content, "Analyze this");
  assert.deepEqual(
    (withImages[0].content as Array<{ type: string }>).map((part) => part.type),
    ["text", "image"],
  );
});
