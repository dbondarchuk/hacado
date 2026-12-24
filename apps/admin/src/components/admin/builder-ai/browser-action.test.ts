import assert from "node:assert/strict";
import { test } from "node:test";
import { builderActionMatches } from "./browser-action";

test("browser action requires the same target, document revision, and settings", () => {
  const original = {
    builder: "page" as const,
    documentId: "page-1",
    documentRevision: "revision-1",
    documentSettings: { title: "Original" },
  };

  assert.equal(builderActionMatches(original, original), true);
  assert.equal(
    builderActionMatches(original, { ...original, documentId: "page-2" }),
    false,
  );

  assert.equal(
    builderActionMatches(original, { ...original, documentId: undefined }),
    false,
  );

  assert.equal(
    builderActionMatches(original, {
      ...original,
      documentRevision: "revision-2",
    }),
    false,
  );

  assert.equal(
    builderActionMatches(original, {
      ...original,
      documentSettings: { title: "Changed" },
    }),
    false,
  );

  assert.equal(
    builderActionMatches(original, { ...original, builder: "footer" }),
    false,
  );
});
