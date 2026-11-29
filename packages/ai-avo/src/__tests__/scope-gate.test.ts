import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  heuristicScopeGate,
  isShortConversationContinuation,
  lastNonEmptyHistoryRole,
} from "../scope-gate";

describe("scope-gate continuations", () => {
  it("treats Yes after an assistant offer as in-scope", () => {
    const result = heuristicScopeGate({
      message: "Yes",
      history: [
        {
          role: "assistant",
          content:
            "Would you like me to find specific December openings to promote?",
        },
      ],
    });

    assert.deepEqual(result, { allowed: true, source: "heuristic" });
  });

  it("does not auto-allow Yes with no prior assistant turn", () => {
    const result = heuristicScopeGate({
      message: "Yes",
      history: [],
    });

    assert.equal(result, null);
  });

  it("allows revenue / forecast phrasing without a model call", () => {
    assert.equal(
      heuristicScopeGate({ message: "Predictions for december?" })?.allowed,
      true,
    );

    assert.equal(
      heuristicScopeGate({
        message: "How can I maximize my income by eoy",
      })?.allowed,
      true,
    );

    assert.equal(
      heuristicScopeGate({ message: "I mean revenue prediction" })?.allowed,
      true,
    );
  });

  it("detects short continuations and last history role", () => {
    assert.equal(isShortConversationContinuation("Yes"), true);
    assert.equal(isShortConversationContinuation("go ahead"), true);
    assert.equal(
      lastNonEmptyHistoryRole([
        { role: "user", content: "hi" },
        { role: "assistant", content: "Want openings?" },
      ]),
      "assistant",
    );
  });
});
