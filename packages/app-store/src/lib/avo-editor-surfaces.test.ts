import assert from "node:assert/strict";
import { test } from "node:test";
import { appAvoEditorSurfaces, isAvoEditorForApp } from "./avo-editor-surfaces";

test("editor surfaces are matched to the owning app", () => {
  assert.equal(isAvoEditorForApp("blog", "blog"), true);
  assert.equal(isAvoEditorForApp("gift-card-design", "gift-card-studio"), true);
  assert.equal(isAvoEditorForApp("gift-card-design", "blog"), false);
  assert.equal(isAvoEditorForApp("constructor", "constructor"), false);
  assert.equal(isAvoEditorForApp("unknown", "unknown"), false);
  assert.ok(appAvoEditorSurfaces.includes("forms"));
  assert.equal(
    isAvoEditorForApp("google-business-profile", "google-business-profile"),
    true,
  );
});
