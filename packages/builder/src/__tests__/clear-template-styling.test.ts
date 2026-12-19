import assert from "node:assert/strict";
import { test } from "node:test";
import { editorHistoryReducer } from "../documents/editor/reducers";

test("clearing page template styles preserves page content and other settings", () => {
  const children = [
    { id: "heading", type: "Heading", data: { text: "Hello" } },
  ];

  const document = {
    id: "root",
    type: "PageLayout",
    data: {
      children,
      fullWidth: true,
      templateStyling: { fonts: { primary: "Montserrat" } },
      templateStylingIncludesChrome: true,
    },
  };

  const result = editorHistoryReducer(document, null, {
    type: "set-block-data",
    value: {
      blockId: "root",
      data: {
        fullWidth: true,
        templateStyling: undefined,
        templateStylingIncludesChrome: undefined,
      },
    },
  });

  assert.deepEqual(result?.document.data.children, children);
  assert.equal(result?.document.data.fullWidth, true);
  assert.equal(result?.document.data.templateStyling, undefined);
  assert.equal(result?.document.data.templateStylingIncludesChrome, undefined);
});
