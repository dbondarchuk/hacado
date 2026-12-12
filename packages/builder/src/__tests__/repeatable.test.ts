import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getRepeatableItems,
  isRepeatable,
  repeatableItemArgs,
} from "../documents/helpers/repeatable";

describe("repeatable helpers", () => {
  it("detects a repeatable block", () => {
    assert.equal(
      isRepeatable({ repeatable: { value: "media", itemName: "media" } }),
      true,
    );

    assert.equal(isRepeatable({}), false);
  });

  it("evaluates the array expression", () => {
    const items = getRepeatableItems(
      { repeatable: { value: "media", itemName: "media" } },
      { media: [{ id: "a" }, { id: "b" }] },
    );

    assert.deepEqual(items, [{ id: "a" }, { id: "b" }]);
  });

  it("slices the array with skip and take", () => {
    const items = getRepeatableItems(
      {
        repeatable: {
          value: "media",
          itemName: "post",
          skip: 1,
          take: 2,
        },
      },
      { media: ["a", "b", "c", "d"] },
    );

    assert.deepEqual(items, ["b", "c"]);
  });

  it("returns an empty list when the expression is not an array", () => {
    const items = getRepeatableItems(
      { repeatable: { value: "media", itemName: "media" } },
      { media: "nope" },
    );

    assert.deepEqual(items, []);
  });

  it("puts the item and 1-based index on args", () => {
    assert.deepEqual(
      repeatableItemArgs({ keep: true }, "media", { id: "a" }, 0),
      {
        keep: true,
        media: { id: "a" },
        mediaIndex: 1,
      },
    );
  });
});
