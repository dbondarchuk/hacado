import assert from "node:assert/strict";
import { test } from "node:test";
import { removeAvoMessageMedia, type AvoChatMessage } from "./types";

test("aborting an assistant inspection removes its media and preserves user references", () => {
  const messages: AvoChatMessage[] = [
    {
      id: "user",
      role: "user",
      content: "Reference",
      createdAt: 1,
      imageAnalysis: "uploaded image",
      segments: [
        {
          type: "media",
          items: [
            {
              storageKey: "private/avo-inspections/aaa.png",
              url: "/user-image",
              labelKey: "avo.images.reference",
            },
          ],
        },
      ],
    },
    {
      id: "assistant",
      role: "assistant",
      content: "Inspecting",
      createdAt: 2,
      segments: [
        { type: "text", text: "Inspecting" },
        {
          type: "media",
          items: [
            {
              storageKey: "private/avo-inspections/bbb.png",
              url: "/site-image",
              labelKey: "avo.images.reference",
            },
          ],
        },
      ],
    },
  ];

  const next = removeAvoMessageMedia(messages, "assistant");
  assert.equal(next[0], messages[0]);
  assert.equal(next[0]?.imageAnalysis, "uploaded image");
  assert.deepEqual(next[1]?.segments, [{ type: "text", text: "Inspecting" }]);
  assert.equal(messages[1]?.segments?.length, 2);
});
