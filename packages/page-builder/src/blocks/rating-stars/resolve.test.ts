import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveRatingStars, starFill } from "./resolve";

describe("resolveRatingStars", () => {
  it("defaults to five filled stars", () => {
    const resolved = resolveRatingStars({});

    assert.equal(resolved.totalStars, 5);
    assert.equal(resolved.rating, 5);
    assert.equal(resolved.showUnfilledStars, true);
    assert.equal(resolved.starCount, 5);
  });

  it("parses templated numeric strings and clamps the scale", () => {
    const resolved = resolveRatingStars({
      totalStars: "5",
      rating: "4.5",
    });

    assert.equal(resolved.totalStars, 5);
    assert.equal(resolved.rating, 4.5);
    assert.equal(resolved.starCount, 5);
    assert.equal(starFill(3, resolved.rating), 1);
    assert.equal(starFill(4, resolved.rating), 0.5);
  });

  it("hides empty stars when showUnfilledStars is false", () => {
    const resolved = resolveRatingStars({
      rating: 3.2,
      totalStars: 5,
      showUnfilledStars: false,
    });

    assert.equal(resolved.starCount, 4);
  });
});
