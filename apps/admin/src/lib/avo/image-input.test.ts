import {
  prepareAvoImage,
  prepareAvoScreenshot,
} from "@hacado/avo-runtime/image-input";
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

test("preserves the detail and full extent of tall screenshots for analysis", async () => {
  const png = await sharp({
    create: { width: 1440, height: 6000, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();

  const metadata = await sharp(await prepareAvoScreenshot(png)).metadata();
  assert.equal(metadata.width, 1200);
  assert.equal(metadata.height, 5000);
  assert.equal(metadata.format, "jpeg");
});

test("uploaded tall references retain the same dimensions and detail as linked references", async () => {
  const png = await sharp({
    create: { width: 1440, height: 6000, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();

  const uploaded = await prepareAvoImage(
    new File([new Uint8Array(png)], "reference.png", { type: "image/png" }),
  );

  const linked = await prepareAvoScreenshot(png);
  const metadata = await sharp(uploaded).metadata();

  assert.equal(metadata.width, 1200);
  assert.equal(metadata.height, 5000);
  assert.deepEqual(uploaded, linked);
});

test("both reference paths preserve orientation and use white behind transparency", async () => {
  const rotated = await sharp({
    create: { width: 80, height: 40, channels: 3, background: "blue" },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();

  const transparent = await sharp({
    create: {
      width: 20,
      height: 20,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .png()
    .toBuffer();

  for (const [bytes, mediaType] of [
    [rotated, "image/jpeg"],
    [transparent, "image/png"],
  ] as const) {
    const uploaded = await prepareAvoImage(
      new File([new Uint8Array(bytes)], "reference", { type: mediaType }),
    );

    assert.deepEqual(uploaded, await prepareAvoScreenshot(bytes));

    if (mediaType === "image/jpeg") {
      const metadata = await sharp(uploaded).metadata();
      assert.equal(metadata.width, 40);
      assert.equal(metadata.height, 80);
    } else {
      const pixels = await sharp(uploaded).raw().toBuffer();
      assert.deepEqual([...pixels.subarray(0, 3)], [255, 255, 255]);
    }
  }
});

test("decodes and bounds real images and rejects spoofed or forbidden files", async () => {
  const png = await sharp({
    create: { width: 1800, height: 100, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();

  const result = await prepareAvoImage(
    new File([new Uint8Array(png)], "reference.png", { type: "image/png" }),
  );

  const metadata = await sharp(result).metadata();
  assert.equal(metadata.format, "jpeg");
  assert.equal(metadata.width, 1200);
  await assert.rejects(
    prepareAvoImage(
      new File([new Uint8Array(png)], "spoof.jpg", { type: "image/jpeg" }),
    ),
  );

  await assert.rejects(
    prepareAvoImage(
      new File(["not an image"], "fake.png", { type: "image/png" }),
    ),
  );

  await assert.rejects(
    prepareAvoImage(
      new File(["<svg/>"], "vector.svg", { type: "image/svg+xml" }),
    ),
  );

  await assert.rejects(
    prepareAvoImage(
      new File([new Uint8Array(10 * 1024 * 1024 + 1)], "large.png", {
        type: "image/png",
      }),
    ),
  );
});
