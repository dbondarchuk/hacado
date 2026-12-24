import assert from "node:assert/strict";
import { test } from "node:test";
import { blogDraftSnapshot } from "../apps/blog/ai/draft-snapshot";
import { matchesAvoEditorSnapshot } from "./avo-editor-snapshot";

test("restored editor state must match the original target and contents", () => {
  const action = {
    appId: "app",
    surface: "forms",
    snapshot: {
      draft: { name: "Original", fields: [{ id: "one" }] },
      formId: "id",
    },
  };

  assert.equal(
    matchesAvoEditorSnapshot(action, {
      appId: "app",
      surface: "forms",
      snapshot: {
        formId: "id",
        draft: { fields: [{ id: "one" }], name: "Original" },
      },
    }),
    true,
  );

  assert.equal(
    matchesAvoEditorSnapshot(action, {
      appId: "other",
      surface: "forms",
      snapshot: action.snapshot,
    }),
    false,
  );

  assert.equal(
    matchesAvoEditorSnapshot(action, {
      appId: "app",
      surface: "blog",
      snapshot: action.snapshot,
    }),
    false,
  );

  assert.equal(
    matchesAvoEditorSnapshot(action, {
      appId: "app",
      surface: "forms",
      snapshot: {
        formId: "id",
        draft: { name: "Changed", fields: [{ id: "one" }] },
      },
    }),
    false,
  );
});

test("fresh blog drafts tolerate a regenerated default date but preserve edited dates", () => {
  const initial = {
    title: "",
    publicationDate: new Date("2026-01-01T00:00:00Z"),
  };

  const reloaded = {
    title: "",
    publicationDate: new Date("2026-01-02T00:00:00Z"),
  };

  assert.deepEqual(
    blogDraftSnapshot(undefined, initial, false),
    blogDraftSnapshot(undefined, reloaded, false),
  );

  assert.notDeepEqual(
    blogDraftSnapshot(undefined, initial, true),
    blogDraftSnapshot(undefined, reloaded, false),
  );

  assert.notDeepEqual(
    blogDraftSnapshot("post", initial, false),
    blogDraftSnapshot("post", reloaded, false),
  );
});
