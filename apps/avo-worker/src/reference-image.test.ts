import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import sharp from "sharp";
import { readReferenceImage } from "./reference-image";

function response(bytes: Buffer, mediaType = "image/png") {
  return {
    headers: () => ({ "content-type": mediaType }),
    body: async () => bytes,
  };
}

test("preserves tall reference images at their original dimensions", async () => {
  const original = await sharp({
    create: { width: 1440, height: 6000, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();

  const result = await readReferenceImage(response(original));
  assert.equal(result.width, 1440);
  assert.equal(result.height, 6000);
  const metadata = await sharp(result.png).metadata();
  assert.equal(metadata.width, 1440);
  assert.equal(metadata.height, 6000);
});

test("normalizes image formats to PNG without browser scaling", async () => {
  for (const format of ["jpeg", "webp", "gif"] as const) {
    const bytes = await sharp({
      create: { width: 40, height: 80, channels: 3, background: "blue" },
    })
      .toFormat(format)
      .toBuffer();

    const result = await readReferenceImage(response(bytes, `image/${format}`));
    assert.equal((await sharp(result.png).metadata()).format, "png");
    assert.equal(result.width, 40);
    assert.equal(result.height, 80);
  }
});

test("bounds noisy compressed references to the storage limit without cropping", async () => {
  const jpeg = await sharp(randomBytes(1440 * 6000 * 3), {
    raw: { width: 1440, height: 6000, channels: 3 },
  })
    .jpeg({ quality: 35 })
    .toBuffer();

  assert.ok(jpeg.length < 5_000_000);
  const result = await readReferenceImage(
    response(jpeg, "image/jpeg"),
    "bounded-reference-review",
  );

  assert.ok(result.png.length <= 8_000_000);
  assert.ok(result.width > 600);
  assert.ok(result.height > 2500);
  assert.ok(Math.abs(result.width / result.height - 1440 / 6000) < 0.001);
  const metadata = await sharp(result.png).metadata();
  assert.equal(metadata.width, result.width);
  assert.equal(metadata.height, result.height);
  assert.equal(metadata.format, "png");
});

test("rejects non-images, spoofed content and oversized image responses", async () => {
  await assert.rejects(readReferenceImage(null));

  await assert.rejects(
    readReferenceImage(response(Buffer.from("<html/>"), "text/html")),
    /must point directly to an image/,
  );

  await assert.rejects(
    readReferenceImage(response(Buffer.from("not an image"))),
  );

  const png = await sharp({
    create: { width: 10, height: 10, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();

  await assert.rejects(
    readReferenceImage(response(png, "image/jpeg")),
    /Invalid reference image content/,
  );

  await assert.rejects(
    readReferenceImage({
      headers: () => ({
        "content-type": "image/png",
        "content-length": "5000001",
      }),
      body: async () => {
        assert.fail("oversized responses should be rejected before reading");
      },
    }),
    /exceeds size limit/,
  );

  await assert.rejects(
    readReferenceImage(response(Buffer.alloc(5_000_001))),
    /exceeds size limit/,
  );
});
