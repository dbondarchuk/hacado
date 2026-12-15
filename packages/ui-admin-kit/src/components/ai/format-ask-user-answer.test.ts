import { decodeAiAnswerValue } from "@hacado/types/ai";
import assert from "node:assert/strict";
import test from "node:test";
import {
  formatLabeledAskUserValue,
  formatStructuredAiAnswer,
  formatUserFacingAiAnswer,
  parseUserFacingAiAnswer,
} from "./format-ask-user-answer";

test("date confirmation options keep their ISO value and display the business timezone", () => {
  const answer = formatLabeledAskUserValue("2026-12-15T15:00:00Z", "Yes");
  assert.equal(decodeAiAnswerValue(answer)?.value, "2026-12-15T15:00:00Z");
  const display = formatUserFacingAiAnswer(answer, "America/Toronto", "en");
  assert.match(display, /10:00/);
  assert.doesNotMatch(display, /15:00|2026-12-15T/);
});

test("all selector and structured field answers preserve values and labels", () => {
  const values = {
    customer: "6900fbda2aa9c6d256a0d7e8",
    service: "hair-cut",
    promo: "FALL-20",
    date: "2026-12-15",
    option: "keep-current",
    text: "Use this full-page reference: https://example-site.com/my-page",
    optional: "",
  };

  const labels = {
    customer: "Maria Lopez",
    service: "Hair cut",
    promo: "Fall sale",
    option: "Keep current size",
  };

  const encoded = JSON.parse(formatStructuredAiAnswer(values, labels));
  for (const [name, value] of Object.entries(values)) {
    if (value) assert.equal(decodeAiAnswerValue(encoded[name])?.value, value);
    else assert.equal(encoded[name], undefined);
  }

  const parts = parseUserFacingAiAnswer(
    JSON.stringify(encoded),
    "America/Toronto",
    "en",
  );

  assert.equal(parts.length, 6);
  assert.deepEqual(parts[0], {
    type: "labeled",
    label: "Maria Lopez",
    value: values.customer,
  });

  assert.equal(
    formatStructuredAiAnswer({ service: values.service }, labels),
    formatLabeledAskUserValue(values.service, labels.service),
  );
});

test("preserves hyphenated URLs and ordinary hyphenated messages", () => {
  for (const text of [
    "can you write blog post similar to https://www.opi.com/blog/nail-trends/your-guide-to-fall-pedicure-colors-and-care",
    "https://example-site.com/my-page?theme=light-blue",
    "Use a full-page screenshot",
    "Please write a post - using this reference",
    '{"topic":"fall - nail colors"}',
  ]) {
    assert.deepEqual(parseUserFacingAiAnswer(text, "UTC"), [
      { type: "text", text },
    ]);

    assert.equal(formatUserFacingAiAnswer(text, "UTC"), text);
  }
});

test("renders explicitly marked selector answers", () => {
  assert.deepEqual(
    parseUserFacingAiAnswer(
      formatLabeledAskUserValue("6900fbda2aa9c6d256a0d7e8", "Maria Lopez"),
      "UTC",
    ),
    [
      {
        type: "labeled",
        label: "Maria Lopez",
        value: "6900fbda2aa9c6d256a0d7e8",
      },
    ],
  );
});

test("renders marked multi-field answers without interpreting ordinary JSON", () => {
  const value = formatLabeledAskUserValue("promo-code", "Fall sale");
  assert.deepEqual(
    parseUserFacingAiAnswer(JSON.stringify({ promo: value }), "UTC"),
    [{ type: "labeled", label: "Fall sale", value: "promo-code" }],
  );
});
