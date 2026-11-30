/**
 * Format bytes as human-readable text.
 *
 * @param bytes Number of bytes.
 * @param si True to use metric (SI) units, aka powers of 1000. False to use
 *           binary (IEC), aka powers of 1024.
 * @param dp Number of decimal places to display.
 *
 * @return Formatted string.
 */
export const humanFileSize = (bytes: number, si = false, dp = 1) => {
  const thresh = si ? 1000 : 1024;

  if (Math.abs(bytes) < thresh) {
    return bytes + " B";
  }

  const units = si
    ? ["kB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"]
    : ["KiB", "MiB", "GiB", "TiB", "PiB", "EiB", "ZiB", "YiB"];

  let u = -1;
  const r = 10 ** dp;

  do {
    bytes /= thresh;
    ++u;
  } while (
    Math.round(Math.abs(bytes) * r) / r >= thresh &&
    u < units.length - 1
  );

  return bytes.toFixed(dp) + " " + units[u];
};

export const getAppointmentBucket = (id: string) => `appointments/${id}`;
export const getCustomerBucket = (id: string) => `customers/${id}`;

export const PUBLIC_ASSET_PREFIX = "public/";
export const PRIVATE_LIBRARY_ASSET_PREFIX = "private/";

export const isPublicAssetPath = (filename: string) =>
  filename.startsWith(PUBLIC_ASSET_PREFIX);

export const isPrivateLibraryAssetPath = (filename: string) =>
  filename.startsWith(PRIVATE_LIBRARY_ASSET_PREFIX);

/** True when the path is under appointment/customer buckets (keep as-is). */
export const isScopedPrivateAssetPath = (filename: string) =>
  filename.startsWith("appointments/") || filename.startsWith("customers/");

export const toPublicAssetPath = (name: string) => {
  const basename = name
    .replace(/^public\//, "")
    .replace(/^private\//, "")
    .replace(/^\//, "");

  return `${PUBLIC_ASSET_PREFIX}${basename}`;
};

export const toPrivateLibraryAssetPath = (name: string) => {
  const basename = name
    .replace(/^public\//, "")
    .replace(/^private\//, "")
    .replace(/^\//, "");

  return `${PRIVATE_LIBRARY_ASSET_PREFIX}${basename}`;
};

export const assetBasename = (filename: string) => {
  const parts = filename.split("/");
  return parts[parts.length - 1] || filename;
};

/** Library asset eligible to migrate/live under `public/` (not appointment/customer). */
export const isLibraryPublicCandidate = (asset: {
  filename: string;
  appointmentId?: string;
  customerId?: string;
}) =>
  !asset.appointmentId &&
  !asset.customerId &&
  !isScopedPrivateAssetPath(asset.filename);

export const buildAssetUrl = (websiteUrl: string, filename: string) => {
  const base = websiteUrl.replace(/\/$/, "");
  const path = `/assets/${filename.replace(/^\//, "")}`;

  return `${base}${path}`;
};

/**
 * Named ladder aligned with Tailwind screens (defaults + custom 3xl–5xl).
 * Target `width` is used for resize + srcset `w`. When the source is narrower,
 * that slot still gets a native-size WebP under the same key so URLs resolve.
 */
export const IMAGE_VARIANT_SIZES = [
  { name: "sm", width: 640 },
  { name: "md", width: 768 },
  { name: "lg", width: 1024 },
  { name: "xl", width: 1280 },
  { name: "2xl", width: 1536 },
  { name: "3xl", width: 1920 },
  { name: "4xl", width: 2240 },
  { name: "5xl", width: 2560 },
] as const;

export type ImageVariantSizeName = (typeof IMAGE_VARIANT_SIZES)[number]["name"];

export const IMAGE_VARIANT_SIZE_NAMES = IMAGE_VARIANT_SIZES.map(
  (size) => size.name,
) as readonly ImageVariantSizeName[];

/**
 * Raster images eligible for WebP variants (including animated GIF/WebP —
 * animation is preserved at generation time via sharp `{ animated: true }`).
 * Skip SVG — vectors stay as the original file.
 */
export const shouldGenerateImageVariants = (
  mimeType: string,
  filename?: string,
) => {
  const mime = (mimeType || "").toLowerCase();
  if (!mime.startsWith("image/")) {
    return false;
  }

  if (mime.includes("svg") || mime === "image/svg+xml") {
    return false;
  }

  if (filename) {
    const lower = filename.toLowerCase();
    if (lower.endsWith(".svg") || lower.endsWith(".svgz")) {
      return false;
    }
  }

  return true;
};

/** True when sharp metadata indicates a multi-frame / animated image. */
export const isAnimatedImageMetadata = (meta: { pages?: number }) =>
  (meta.pages ?? 1) > 1;

/**
 * Variant key: append `@{size}.webp` to the full original path so the
 * original is recoverable by stripping the suffix
 * (`public/photo.png` → `public/photo.png@md.webp`).
 */
export const buildImageVariantFilename = (
  filename: string,
  size: ImageVariantSizeName,
) => `${filename}@${size}.webp`;

/**
 * Parse a public WebP variant key (`public/foo.png@sm.webp`, `…@5xl.webp`).
 * `stemPath` is the original object key (extension kept).
 * Variants are S3 siblings only — they are not separate Mongo asset rows.
 */
export const parsePublicImageVariantPath = (
  filename: string,
): {
  size: ImageVariantSizeName;
  width: number;
  stemPath: string;
} | null => {
  if (!isPublicAssetPath(filename)) {
    return null;
  }

  const match = filename.match(/^(.*)@(sm|md|lg|xl|2xl|3xl|4xl|5xl)\.webp$/i);
  if (!match) {
    return null;
  }

  const size = match[2]!.toLowerCase() as ImageVariantSizeName;
  const entry = IMAGE_VARIANT_SIZES.find((item) => item.name === size);
  if (!entry) {
    return null;
  }

  return { size, width: entry.width, stemPath: match[1]! };
};

export const isPublicImageVariantPath = (filename: string) =>
  parsePublicImageVariantPath(filename) != null;

/**
 * Resolve a page-builder image URL to a public asset path for variant URLs.
 * Matches `/assets/public/...` (relative) or an absolute URL whose pathname
 * starts with `/assets/public/` — not a mid-string `/assets/` substring.
 */
export const resolvePublicAssetPath = (
  src: string,
): { prefix: string; assetPath: string } | null => {
  const pathOnly = (src.split("?")[0] ?? src).trim();
  if (!pathOnly) {
    return null;
  }

  let prefix: string;
  let assetPath: string;

  if (pathOnly.startsWith("/assets/")) {
    prefix = "/assets/";
    assetPath = pathOnly.slice("/assets/".length);
  } else {
    try {
      const url = new URL(pathOnly);
      if (!url.pathname.startsWith("/assets/")) {
        return null;
      }

      prefix = `${url.origin}/assets/`;
      assetPath = url.pathname.slice("/assets/".length);
    } catch {
      return null;
    }
  }

  if (
    !isPublicAssetPath(assetPath) ||
    !shouldGenerateImageVariants("image/", assetPath)
  ) {
    return null;
  }

  return { prefix, assetPath };
};

/** `srcSet` candidates (`@sm`…`@5xl` with Tailwind-aligned `w` descriptors). */
export const buildPublicAssetSrcSet = (src: string): string | undefined => {
  const resolved = resolvePublicAssetPath(src);
  if (!resolved) {
    return undefined;
  }

  return IMAGE_VARIANT_SIZES.map(({ name, width }) => {
    const variantPath = buildImageVariantFilename(resolved.assetPath, name);
    return `${resolved.prefix}${variantPath} ${width}w`;
  }).join(", ");
};

/**
 * CSS for public-asset backgrounds: min-width ladder of WebP variants only.
 * Single layer so background-blend-mode / color overlay stay correct (multi-url
 * layers double-fetch and break overlay blending).
 */
export const buildPublicAssetBackgroundImageCSS = (src: string): string => {
  const fallback = `background-image: url(${src});`;
  const resolved = resolvePublicAssetPath(src);
  if (!resolved) {
    return fallback;
  }

  const rule = (variantUrl: string) => `background-image: url(${variantUrl});`;

  const [first, ...rest] = IMAGE_VARIANT_SIZES;
  const lines = [
    rule(
      `${resolved.prefix}${buildImageVariantFilename(resolved.assetPath, first!.name)}`,
    ),
  ];

  for (const { name, width } of rest) {
    const variantUrl = `${resolved.prefix}${buildImageVariantFilename(resolved.assetPath, name)}`;
    lines.push(`@media (min-width: ${width}px) {\n  ${rule(variantUrl)}\n}`);
  }

  return lines.join("\n");
};

export const validateFileType = (file: File, acceptString: string) => {
  if (!acceptString) {
    return true; // No accept attribute specified, so all files are technically "accepted"
  }

  const acceptedTypes = acceptString.replace(/\s/g, "").split(",");

  // Check if any accepted type matches the file's type or extension
  return acceptedTypes.some((accept) => {
    // Escape special characters for regex, then replace '*' with '.*'
    const regex = new RegExp(
      accept.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&").replace("\\*", ".*"),
    );

    // Check if the file's MIME type matches the pattern
    if (regex.test(file.type)) {
      return true;
    }

    // Also check if the file's extension matches if an extension was provided
    if (accept.startsWith(".")) {
      const fileExtension = file.name.split(".").pop()?.toLowerCase();
      const acceptedExtension = accept.substring(1).toLowerCase();
      return fileExtension === acceptedExtension;
    }

    return false;
  });
};
