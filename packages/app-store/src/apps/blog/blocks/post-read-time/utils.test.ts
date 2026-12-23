import assert from "node:assert/strict";
import test from "node:test";
import { calculateReadingTimeMinutes } from "./utils";

test("reading time counts current rich-text content", () => {
  const text = Array(250).fill("word").join(" ");
  assert.equal(
    calculateReadingTimeMinutes(
      [{ type: "paragraph", content: [{ text }] }],
      200,
    ),
    2,
  );
});
