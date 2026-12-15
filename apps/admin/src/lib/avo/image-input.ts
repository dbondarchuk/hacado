import sharp from "sharp";

export async function prepareAvoScreenshot(bytes: Buffer): Promise<Buffer> {
  return sharp(bytes, { limitInputPixels: 40_000_000 })
    .resize({
      width: 1200,
      height: 15000,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 75 })
    .toBuffer();
}

export async function prepareAvoImage(file: File): Promise<Buffer> {
  if (
    !file.size ||
    file.size > 10 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw new Error("Invalid image");

  const bytes = Buffer.from(await file.arrayBuffer());
  const metadata = await sharp(bytes, {
    limitInputPixels: 40_000_000,
  }).metadata();

  if (
    !metadata.format ||
    !["jpeg", "png", "webp"].includes(metadata.format) ||
    file.type !== `image/${metadata.format}`
  )
    throw new Error("Invalid image content");

  return sharp(bytes)
    .rotate()
    .resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 80 })
    .toBuffer();
}
