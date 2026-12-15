import assert from "node:assert/strict";
import test from "node:test";
import { finalizeMessageSegments } from "./finalize-message-segments";
import type { AiChatStreamSegment } from "./types";

test("shows a completion summary returned after streamed narration and progress", () => {
  const segments: AiChatStreamSegment[] = [
    { type: "text", text: "I'll draft the post." },
    { type: "steps", steps: ["Parsing"] },
  ];

  assert.deepEqual(finalizeMessageSegments(segments, "Created the draft."), [
    ...segments,
    { type: "text", text: "Created the draft." },
  ]);
});

test("does not repeat an already streamed final response", () => {
  const segments: AiChatStreamSegment[] = [
    { type: "text", text: "I'll draft the post." },
    { type: "steps", steps: ["Parsing"] },
    { type: "text", text: "Created the draft." },
  ];

  assert.equal(
    finalizeMessageSegments(segments, "Created the draft."),
    segments,
  );

  assert.equal(
    finalizeMessageSegments(
      segments,
      "I'll draft the post.\n\nCreated the draft.",
    ),
    segments,
  );
});
