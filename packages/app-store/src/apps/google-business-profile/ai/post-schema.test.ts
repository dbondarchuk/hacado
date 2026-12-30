import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeGbpPostAiProposal,
  parseGbpPostAiProposalText,
} from "./post-schema";

test("parseGbpPostAiProposalText reads fenced JSON", () => {
  const proposal = parseGbpPostAiProposalText(
    [
      "```json",
      JSON.stringify({
        summary: "Saturday hours are 10 to 4.",
        topicType: "STANDARD",
        summaryText: "I wrote a Saturday hours update.",
      }),
      "```",
    ].join("\n"),
  );

  assert.equal(proposal.summary, "Saturday hours are 10 to 4.");
  assert.equal(proposal.topicType, "STANDARD");
});

test("parseGbpPostAiProposalText rejects text without JSON", () => {
  assert.throws(
    () => parseGbpPostAiProposalText("no json here"),
    /google_business_profile_ai_invalid_json/,
  );
});

test("mergeGbpPostAiProposal keeps draft fields the proposal omits", () => {
  const merged = mergeGbpPostAiProposal(
    {
      summary: "Old text",
      topicType: "OFFER",
      ctaUrl: "https://example.com",
      ctaActionType: "BOOK",
    },
    { summary: "New text" },
  );

  assert.equal(merged.summary, "New text");
  assert.equal(merged.topicType, "OFFER");
  assert.equal(merged.ctaUrl, "https://example.com");
  assert.equal(merged.ctaActionType, "BOOK");
});
