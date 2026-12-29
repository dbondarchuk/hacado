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
  const encodedPath = filename
    .replace(/^\//, "")
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");

  return `${base}/assets/${encodedPath}`;
};

/**
 * Named ladder: `thumb` for admin/list previews, then Tailwind-aligned screens
 * (defaults + custom 3xl–5xl). Target `width` is used for resize + srcset `w`.
 * When the source is narrower, that slot still gets a native-size WebP.
 */
export const IMAGE_VARIANT_SIZES = [
  { name: "thumb", width: 256 },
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

/** Full-bleed / layout sizes — excludes `thumb` (preview-only). */
export const IMAGE_VARIANT_LAYOUT_SIZES = IMAGE_VARIANT_SIZES.filter(
  (size) => size.name !== "thumb",
);

const RASTER_IMAGE_EXT_RE = /\.(jpe?g|png|gif|webp|avif|bmp|tiff?)$/i;

/**
 * Raster images eligible for WebP variants (including animated GIF/WebP —
 * animation is preserved at generation time via sharp `{ animated: true }`).
 * Skip SVG — vectors stay as the original file.
 *
 * Prefer `mimeType` when known. Without it (or with a bare `"image/"`
 * placeholder), only known raster extensions on `filename` are allowed.
 */
export const shouldGenerateImageVariants = (input: {
  filename?: string;
  mimeType?: string;
}) => {
  const mime = (input.mimeType || "").toLowerCase().trim();
  const lower = input.filename?.toLowerCase() ?? "";

  if (
    mime.includes("svg") ||
    mime === "image/svg+xml" ||
    lower.endsWith(".svg") ||
    lower.endsWith(".svgz")
  ) {
    return false;
  }

  // Real image/* subtype (not the bare "image/" prefix).
  if (mime.startsWith("image/") && mime.length > "image/".length) {
    return true;
  }

  if (!mime || mime === "image/") {
    return RASTER_IMAGE_EXT_RE.test(lower);
  }

  return false;
};

/** True when sharp metadata indicates a multi-frame / animated image. */
export const isAnimatedImageMetadata = (meta: { pages?: number }) =>
  (meta.pages ?? 1) > 1;

/**
 * Storage key for a sized WebP sibling
 * (`public/photo.png` → `public/photo.png@md.webp`).
 */
export const buildImageVariantFilename = (
  filename: string,
  size: ImageVariantSizeName,
) => `${filename}@${size}.webp`;

export const parseImageVariantSizeName = (
  value: string | null | undefined,
): ImageVariantSizeName | null => {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  return IMAGE_VARIANT_SIZE_NAMES.includes(normalized as ImageVariantSizeName)
    ? (normalized as ImageVariantSizeName)
    : null;
};

/**
 * Parse a stored WebP variant key (`…/foo.png@sm.webp`).
 * `stemPath` is the original object key (extension kept).
 */
export const parseImageVariantPath = (
  filename: string,
): {
  size: ImageVariantSizeName;
  width: number;
  stemPath: string;
} | null => {
  const match = filename.match(
    /^(.*)@(thumb|sm|md|lg|xl|2xl|3xl|4xl|5xl)\.webp$/i,
  );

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

export const isImageVariantPath = (filename: string) =>
  parseImageVariantPath(filename) != null;

/** Request URL for a size: `/assets/public/foo.png?size=md`. */
export const buildPublicAssetSizeUrl = (
  src: string,
  size: ImageVariantSizeName,
): string | undefined => {
  const resolved = resolvePublicAssetPath(src);
  if (!resolved) {
    return undefined;
  }

  return `${resolved.prefix}${resolved.assetPath}?size=${size}`;
};

/**
 * Resolve a page-builder image URL to an asset path for `?size=` URLs.
 * Matches `/assets/...` (relative) or absolute URLs whose pathname starts with
 * `/assets/` — public and private library/scoped paths.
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

  if (!shouldGenerateImageVariants({ filename: assetPath })) {
    return null;
  }

  return { prefix, assetPath };
};

/** `srcSet` candidates (`?size=thumb`…`5xl` with `w` descriptors). */
export const buildPublicAssetSrcSet = (src: string): string | undefined => {
  const resolved = resolvePublicAssetPath(src);
  if (!resolved) {
    return undefined;
  }

  return IMAGE_VARIANT_SIZES.map(({ name, width }) => {
    const url = `${resolved.prefix}${resolved.assetPath}?size=${name}`;
    return `${url} ${width}w`;
  }).join(", ");
};

/**
 * CSS for public-asset backgrounds: min-width ladder of layout `?size=` WebPs
 * (skips `thumb`). Single layer so blend-mode / color overlay stay correct.
 */
export const buildPublicAssetBackgroundImageCSS = (src: string): string => {
  const fallback = `background-image: url(${src});`;
  const resolved = resolvePublicAssetPath(src);
  if (!resolved) {
    return fallback;
  }

  const rule = (variantUrl: string) => `background-image: url(${variantUrl});`;

  const [first, ...rest] = IMAGE_VARIANT_LAYOUT_SIZES;
  const lines = [
    rule(`${resolved.prefix}${resolved.assetPath}?size=${first!.name}`),
  ];

  for (const { name, width } of rest) {
    const variantUrl = `${resolved.prefix}${resolved.assetPath}?size=${name}`;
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
