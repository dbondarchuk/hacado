import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { prepareAvoImage, prepareAvoScreenshot } from "./image-input";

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
  assert.equal(metadata.width, 1600);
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
