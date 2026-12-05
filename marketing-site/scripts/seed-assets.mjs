/**
 * Upload marketing-site public images as organization assets (S3 + Mongo),
 * then rewrite structure JSON image paths to `/assets/public/{filename}`.
 */
import {
  DeleteObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { ObjectId } from "mongodb";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_ASSETS = path.join(__dirname, "../public/assets");
const ASSETS_COLLECTION = "assets";
const PUBLIC_PREFIX = "public/";
const PUBLIC_CACHE_CONTROL = "public, max-age=31536000, immutable";

const MIME_BY_EXT = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

/**
 * @typedef {{
 *   region: string,
 *   accessKeyId: string,
 *   secretAccessKey: string,
 *   endpoint?: string,
 *   bucket: string,
 *   forcePathStyle: boolean,
 * }} S3Config
 */

/**
 * Map content `/assets/...` paths to org asset filenames under `public/`.
 * - `/assets/svg/check.svg` → `public/svg/check.svg`
 * - `/assets/generated/hero.png` → `public/marketing/generated/hero.png`
 * - `/assets/photos/...`, `/assets/logos/...` → under `public/marketing/`
 *
 * @param {string} sourcePath e.g. /assets/photos/admin-calendar.png
 */
export function marketingAssetFilename(sourcePath) {
  const normalized = sourcePath
    .replace(/^\/assets\/?/, "")
    .replace(/\\/g, "/")
    .replace(/ /g, "_");
  if (!normalized || normalized.includes("..")) {
    throw new Error(`Invalid asset path: ${sourcePath}`);
  }
  if (normalized.startsWith("svg/")) {
    return `${PUBLIC_PREFIX}${normalized}`;
  }
  return `${PUBLIC_PREFIX}marketing/${normalized}`;
}

/** Pre-migrate key without `public/` (e.g. `marketing/foo.png`, `svg/check.svg`). */
function legacyAssetFilename(filename) {
  if (!filename.startsWith(PUBLIC_PREFIX)) return null;
  return filename.slice(PUBLIC_PREFIX.length);
}

/** @param {string} sourcePath */
export function resolvePublicFile(sourcePath) {
  const relative = sourcePath.replace(/^\/assets\/?/, "").replace(/\\/g, "/");
  return path.join(PUBLIC_ASSETS, ...relative.split("/"));
}

/** @param {Buffer} buf */
function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

/** @param {string} filePath */
function mimeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_BY_EXT[ext] || "application/octet-stream";
}

/** Matches `/assets/...` paths, including those embedded in HTML. */
const ASSET_PATH_RE = /\/assets\/(?!placeholder)[^\s"'<>?]+/g;

/**
 * @param {string} value
 * @returns {string[]}
 */
function extractAssetPaths(value) {
  const matches = value.match(ASSET_PATH_RE);
  if (!matches) return [];
  return matches.map((p) => p.split("?")[0]);
}

/**
 * @param {unknown} value
 * @param {Set<string>} out
 */
function collectAssetPaths(value, out) {
  if (typeof value === "string") {
    for (const p of extractAssetPaths(value)) out.add(p);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectAssetPaths(item, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) collectAssetPaths(v, out);
  }
}

/**
 * @param {unknown} value
 * @param {Map<string, string>} pathMap
 * @returns {unknown}
 */
export function rewriteAssetPaths(value, pathMap) {
  if (typeof value === "string") {
    if (!value.includes("/assets/")) return value;
    // Exact path (optionally with query)
    const bare = value.split("?")[0];
    const mappedExact = pathMap.get(bare);
    if (mappedExact && (value === bare || value.startsWith(`${bare}?`))) {
      const qs = value.includes("?") ? value.slice(value.indexOf("?")) : "";
      return `${mappedExact}${qs}`;
    }
    // Embedded in HTML / longer strings
    return value.replace(ASSET_PATH_RE, (match) => {
      const pathOnly = match.split("?")[0];
      return pathMap.get(pathOnly) || match;
    });
  }
  if (Array.isArray(value)) {
    return value.map((item) => rewriteAssetPaths(item, pathMap));
  }
  if (value && typeof value === "object") {
    /** @type {Record<string, unknown>} */
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = rewriteAssetPaths(v, pathMap);
    }
    return out;
  }
  return value;
}

/** @param {S3Config} config */
export function createS3Client(config) {
  return new S3Client({
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    endpoint: config.endpoint || undefined,
    forcePathStyle: config.forcePathStyle,
  });
}

/**
 * @param {S3Client} client
 * @param {string} bucket
 */
export async function validateS3Connection(client, bucket) {
  await client.send(new HeadBucketCommand({ Bucket: bucket }));
}

/**
 * Upload one file as an org asset under `public/`. Reuses when hash matches;
 * promotes legacy (non-`public/`) records to the public key.
 * With `force`, always re-uploads to the configured bucket and recreates
 * the assets record, even when the DB already has a matching hash - use
 * when a record exists but its object landed in the wrong bucket.
 *
 * @param {import('mongodb').Db} db
 * @param {string} organizationId
 * @param {S3Client} client
 * @param {S3Config} config
 * @param {string} filePath
 * @param {string} filename asset key, e.g. public/marketing/logo.svg
 * @param {string} [description]
 * @param {{ force?: boolean }} [options]
 * @returns {Promise<{ url: string, action: "uploaded" | "updated" | "reused" | "forced" }>}
 */
export async function uploadOrgAsset(
  db,
  organizationId,
  client,
  config,
  filePath,
  filename,
  description = "Marketing site",
  options = {},
) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing file for /assets/${filename}: ${filePath}`);
  }
  const body = fs.readFileSync(filePath);
  const hash = sha256(body);
  const mimeType = mimeFor(filePath);
  const assets = db.collection(ASSETS_COLLECTION);
  const now = new Date();
  const legacy = legacyAssetFilename(filename);
  const byNameQuery = {
    organizationId,
    $or: [
      { filename },
      ...(legacy
        ? [
            { filename: legacy },
            { legacyFilenames: legacy },
            { legacyFilenames: filename },
          ]
        : []),
    ],
  };
  const byName = await assets.findOne(byNameQuery);
  const force = options.force === true;
  const alreadyPublic = byName?.filename === filename;
  if (!force && byName && byName.hash === hash && alreadyPublic) {
    return { url: `/assets/${filename}`, action: "reused" };
  }

  await putObject(client, config, organizationId, filename, body, mimeType);

  if (force && byName) {
    if (!alreadyPublic && byName.filename && byName.filename !== filename) {
      await deleteObject(client, config, organizationId, byName.filename);
    }

    await assets.deleteMany(byNameQuery);
    await assets.insertOne({
      _id: new ObjectId().toString(),
      organizationId,
      filename,
      mimeType,
      size: body.length,
      hash,
      uploadedAt: now,
      description,
      ...(legacy ? { legacyFilenames: [legacy] } : {}),
    });
    return { url: `/assets/${filename}`, action: "forced" };
  }

  if (byName) {
    /** @type {Record<string, unknown>} */
    const $set = {
      filename,
      hash,
      size: body.length,
      mimeType,
      uploadedAt: now,
      description,
    };
    /** @type {Record<string, unknown>} */
    const update = { $set };

    if (!alreadyPublic && byName.filename && byName.filename !== filename) {
      update.$addToSet = { legacyFilenames: byName.filename };
      await deleteObject(client, config, organizationId, byName.filename);
    }

    await assets.updateOne({ _id: byName._id }, update);
    return { url: `/assets/${filename}`, action: "updated" };
  }

  await assets.insertOne({
    _id: new ObjectId().toString(),
    organizationId,
    filename,
    mimeType,
    size: body.length,
    hash,
    uploadedAt: now,
    description,
    ...(legacy ? { legacyFilenames: [legacy] } : {}),
  });
  return { url: `/assets/${filename}`, action: "uploaded" };
}

/**
 * @param {S3Client} client
 * @param {S3Config} config
 * @param {string} organizationId
 * @param {string} filename
 * @param {Buffer} body
 * @param {string} mimeType
 */
async function putObject(client, config, organizationId, filename, body, mimeType) {
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: `${organizationId}/${filename}`,
      Body: body,
      ContentLength: body.length,
      ContentType: mimeType,
      ACL: "public-read",
      CacheControl: PUBLIC_CACHE_CONTROL,
    }),
  );
}

/**
 * @param {S3Client} client
 * @param {S3Config} config
 * @param {string} organizationId
 * @param {string} filename
 */
async function deleteObject(client, config, organizationId, filename) {
  try {
    await client.send(
      new DeleteObjectCommand({
        Bucket: config.bucket,
        Key: `${organizationId}/${filename}`,
      }),
    );
  } catch (error) {
    console.warn(
      `  warn: failed to delete legacy ${organizationId}/${filename}:`,
      error instanceof Error ? error.message : error,
    );
  }
}

/**
 * @param {import('mongodb').Db} db
 * @param {string} organizationId
 * @param {S3Client} client
 * @param {S3Config} config
 * @param {{ header?: unknown, headers?: unknown[], footer: unknown, pages: unknown[] }} structure
 * @param {{ forceAssets?: boolean }} [options]
 * @returns {Promise<{ header: unknown, headers: unknown[], footer: unknown, pages: unknown[], uploaded: number, reused: number, updated: number, forced: number }>}
 */
export async function uploadAndRewriteStructure(
  db,
  organizationId,
  client,
  config,
  structure,
  options = {},
) {
  const paths = new Set();
  collectAssetPaths(structure, paths);

  /** @type {Map<string, string>} */
  const pathMap = new Map();
  let uploaded = 0;
  let reused = 0;
  let updated = 0;
  let forced = 0;

  const sorted = [...paths].sort();
  for (const sourcePath of sorted) {
    const result = await uploadOrgAsset(
      db,
      organizationId,
      client,
      config,
      resolvePublicFile(sourcePath),
      marketingAssetFilename(sourcePath),
      "Marketing site",
      { force: options.forceAssets === true },
    );
    pathMap.set(sourcePath, result.url);
    if (result.action === "reused") reused += 1;
    else if (result.action === "updated") updated += 1;
    else if (result.action === "forced") forced += 1;
    else uploaded += 1;
    console.log(`  ${result.action} ${sourcePath} → ${result.url}`);
  }

  const headersSource = Array.isArray(structure.headers)
    ? structure.headers
    : structure.header
      ? [structure.header]
      : [];
  const headers = headersSource.map((h) => rewriteAssetPaths(h, pathMap));

  return {
    header: headers[0],
    headers,
    footer: rewriteAssetPaths(structure.footer, pathMap),
    pages: structure.pages.map((p) => rewriteAssetPaths(p, pathMap)),
    uploaded,
    reused,
    updated,
    forced,
  };
}

