import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAssetUrl } from "./file";

test("buildAssetUrl encodes spaces so Google can fetch the image", () => {
  assert.equal(
    buildAssetUrl(
      "https://vivid.example.com/",
      "public/Structured gel french.jpg",
    ),
    "https://vivid.example.com/assets/public/Structured%20gel%20french.jpg",
  );
});

test("buildAssetUrl encodes each path segment", () => {
  assert.equal(
    buildAssetUrl("https://studio.example.com", "public/cover & shop.png"),
    "https://studio.example.com/assets/public/cover%20%26%20shop.png",
  );
});
