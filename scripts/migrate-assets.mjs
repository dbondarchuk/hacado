/**
 * Self-contained assets migration for engineers (run per environment).
 *
 * Copies library assets under `public/`, optionally mirrors everything to a
 * destination S3 (new bucket/endpoint), generates WebP variants, rewrites
 * content refs, and optionally deletes legacy keys. Idempotent + resumable.
 *
 * Usage (from repo root):
 *   node scripts/migrate-assets.mjs --env-file=apps/admin/.env.production
 *   node scripts/migrate-assets.mjs --org=my-slug --phase=all --concurrency=4
 *   node scripts/migrate-assets.mjs --dest-s3-endpoint=https://s3.new.example \
 *     --dest-s3-bucket=assets-v2 --dest-s3-region=us-east-1
 *   node scripts/migrate-assets.mjs --phase=all --skip-phase=rewrite-assets,rewrite-content
 *   node scripts/migrate-assets.mjs --source-s3-bucket=old-assets --dest-s3-bucket=new-assets
 *
 * Phases (default: all = sync → rewrite-assets → variants → rewrite-content):
 *   sync              Copy objects source→dest (public/ target key for library files)
 *   rewrite-assets    Update Mongo filenames → public/ + legacyFilenames
 *   variants          Sharp WebP siblings for public/ images on dest
 *   rewrite-content   Rewrite /assets/{legacy} → /assets/public/... in content
 *   cleanup-legacy    Delete legacy S3 keys on dest (and optionally source)
 *   all               sync + rewrite-assets + variants + rewrite-content (cleanup opt-in)
 *
 * Resume: state file tracks per-org cursors. Re-run the same command after a
 * crash; completed assets are skipped (public/ already set, variants ready, …).
 * Use --force to ignore the state JSON and restart phase cursors from scratch.
 *
 * Requires: MONGODB_URI, MONGODB_DB, S3_* (source; overridable via --source-s3-*).
 * Destination S3 via --dest-* (defaults to source).
 */

import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { MongoClient, ObjectId } from "mongodb";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const require = createRequire(import.meta.url);

const dotenv = require("dotenv");
const sharp = require("sharp");

const ASSETS = "assets";
const ORGS = "organizations";
const REWRITE_COLLECTIONS = [
  "pages",
  "page-headers",
  "page-footers",
  "templates",
  "configuration",
];

const PUBLIC_PREFIX = "public/";
/** Aligned with Tailwind screens + custom 3xl–5xl (see @hacado/utils/file). */
const IMAGE_VARIANT_SIZES = [
  { name: "sm", width: 640 },
  { name: "md", width: 768 },
  { name: "lg", width: 1024 },
  { name: "xl", width: 1280 },
  { name: "2xl", width: 1536 },
  { name: "3xl", width: 1920 },
  { name: "4xl", width: 2240 },
  { name: "5xl", width: 2560 },
];
const CACHE_PUBLIC = "public, max-age=31536000, immutable";

const PHASES = [
  "sync",
  "rewrite-assets",
  "variants",
  "rewrite-content",
  "cleanup-legacy",
];

// ---------------------------------------------------------------------------
// Env / CLI
// ---------------------------------------------------------------------------

/** @param {string} dir */
function loadEnvIfPresent(dir) {
  for (const name of [".env", ".env.local"]) {
    const p = path.join(dir, name);
    if (fs.existsSync(p)) {
      dotenv.config({ path: p, override: true });
      log("info", `Loaded env ${p}`);
    }
  }
}

/** @param {string} filePath */
function loadEnvFile(filePath) {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Env file not found: ${resolved}`);
  }
  const result = dotenv.config({ path: resolved, override: true });
  if (result.error) throw result.error;
  log("info", `Loaded env ${resolved}`);
}

/**
 * @param {string[]} argv
 */
function parseArgs(argv) {
  /** @type {Record<string, string | boolean | number | string[] | null>} */
  const out = {
    envFile: null,
    org: null,
    phase: "all",
    skipPhases: [],
    concurrency: 4,
    batchSize: 50,
    dryRun: false,
    force: false,
    includeCleanup: false,
    cleanupSource: false,
    stateFile: path.join(REPO_ROOT, ".migrate-assets-state.json"),
    sourceEndpoint: null,
    sourceBucket: null,
    sourceRegion: null,
    sourceAccessKey: null,
    sourceSecretKey: null,
    sourceForcePathStyle: null,
    destEndpoint: null,
    destBucket: null,
    destRegion: null,
    destAccessKey: null,
    destSecretKey: null,
    destForcePathStyle: null,
  };

  const take = (flag) => {
    const eq = argv.find((a) => a.startsWith(`${flag}=`));
    if (eq) return eq.slice(flag.length + 1);
    const i = argv.indexOf(flag);
    if (i >= 0) return argv[i + 1] ?? "";
    return undefined;
  };

  /** Collect `--flag=a,b` and repeated `--flag a` / `--flag=a` values. */
  const takeAll = (flag) => {
    /** @type {string[]} */
    const values = [];
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a.startsWith(`${flag}=`)) {
        values.push(a.slice(flag.length + 1));
      } else if (a === flag) {
        values.push(argv[i + 1] ?? "");
        i += 1;
      }
    }
    return values;
  };

  const envFile = take("--env-file");
  if (envFile !== undefined) out.envFile = envFile;

  const org = take("--org") ?? take("--organization") ?? take("--slug");
  if (org !== undefined) out.org = org;

  const phase = take("--phase");
  if (phase !== undefined) {
    // Allow `--phase=sync,variants` or a single name / all
    out.phase = String(phase)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .join(",");
  }

  const skipRaw = [
    ...takeAll("--skip-phase"),
    ...takeAll("--skip-phases"),
    ...takeAll("--skip"),
  ];
  out.skipPhases = [
    ...new Set(
      skipRaw
        .flatMap((s) => String(s).split(","))
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];

  const concurrency = take("--concurrency");
  if (concurrency !== undefined)
    out.concurrency = Math.max(1, Number(concurrency) || 4);

  const batchSize = take("--batch-size");
  if (batchSize !== undefined)
    out.batchSize = Math.max(1, Number(batchSize) || 50);

  const stateFile = take("--state-file");
  if (stateFile !== undefined) out.stateFile = path.resolve(stateFile);

  if (argv.includes("--dry-run")) out.dryRun = true;
  if (argv.includes("--force")) out.force = true;
  if (argv.includes("--include-cleanup")) out.includeCleanup = true;
  if (argv.includes("--cleanup-source")) out.cleanupSource = true;

  const sourceEndpoint = take("--source-s3-endpoint");
  if (sourceEndpoint !== undefined) out.sourceEndpoint = sourceEndpoint;
  const sourceBucket = take("--source-s3-bucket");
  if (sourceBucket !== undefined) out.sourceBucket = sourceBucket;
  const sourceRegion = take("--source-s3-region");
  if (sourceRegion !== undefined) out.sourceRegion = sourceRegion;
  const sourceAccessKey = take("--source-s3-access-key");
  if (sourceAccessKey !== undefined) out.sourceAccessKey = sourceAccessKey;
  const sourceSecretKey = take("--source-s3-secret-key");
  if (sourceSecretKey !== undefined) out.sourceSecretKey = sourceSecretKey;
  const sourceForce = take("--source-s3-force-path-style");
  if (sourceForce !== undefined) {
    out.sourceForcePathStyle =
      sourceForce === "" || sourceForce.toLowerCase() === "true";
  }

  const destEndpoint = take("--dest-s3-endpoint");
  if (destEndpoint !== undefined) out.destEndpoint = destEndpoint;
  const destBucket = take("--dest-s3-bucket");
  if (destBucket !== undefined) out.destBucket = destBucket;
  const destRegion = take("--dest-s3-region");
  if (destRegion !== undefined) out.destRegion = destRegion;
  const destAccessKey = take("--dest-s3-access-key");
  if (destAccessKey !== undefined) out.destAccessKey = destAccessKey;
  const destSecretKey = take("--dest-s3-secret-key");
  if (destSecretKey !== undefined) out.destSecretKey = destSecretKey;
  const destForce = take("--dest-s3-force-path-style");
  if (destForce !== undefined) {
    out.destForcePathStyle =
      destForce === "" || destForce.toLowerCase() === "true";
  }

  if (argv.includes("--help") || argv.includes("-h")) out.help = true;

  return out;
}

function printHelp() {
  console.log(`migrate-assets — copy library assets to public/, optional new S3, variants, rewrite

Usage:
  node scripts/migrate-assets.mjs [options]

Options:
  --env-file=<path>              Load this env file (also loads repo + apps/admin .env*)
  --org=<id|slug>                Limit to one organization (default: all)
  --phase=<name[,name…]|all>     sync | rewrite-assets | variants | rewrite-content | cleanup-legacy | all
  --skip-phase=<name[,name…]>    Omit phase(s) from the run (repeatable). Aliases: --skip, --skip-phases
  --concurrency=<n>              Parallel asset workers (default 4)
  --batch-size=<n>               Cursor page size (default 50)
  --state-file=<path>            Resume state JSON (default .migrate-assets-state.json)
  --force                        Ignore existing state JSON; start phases from scratch
  --dry-run                      Log actions without writing
  --include-cleanup              With --phase=all, also run cleanup-legacy
  --cleanup-source               On cleanup, also delete legacy keys from source S3

Source S3 (defaults from env S3_*; CLI overrides win):
  --source-s3-endpoint=<url>
  --source-s3-bucket=<name>
  --source-s3-region=<region>
  --source-s3-access-key=<key>
  --source-s3-secret-key=<secret>
  --source-s3-force-path-style

Destination S3 (omit to migrate in-place on source bucket):
  --dest-s3-endpoint=<url>
  --dest-s3-bucket=<name>
  --dest-s3-region=<region>
  --dest-s3-access-key=<key>     Default: source access key
  --dest-s3-secret-key=<secret>  Default: source secret key
  --dest-s3-force-path-style     Default: source force-path-style

Mongo from env: MONGODB_URI, MONGODB_DB.
`);
}

// ---------------------------------------------------------------------------
// Logging
// ---------------------------------------------------------------------------

/** @param {"debug"|"info"|"warn"|"error"} level */
function log(level, message, extra) {
  const ts = new Date().toISOString();
  const line = extra
    ? `${ts} [${level}] ${message} ${JSON.stringify(extra)}`
    : `${ts} [${level}] ${message}`;
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

// ---------------------------------------------------------------------------
// S3 helpers
// ---------------------------------------------------------------------------

/**
 * @param {Record<string, string | boolean | undefined>} cfg
 */
function createS3Client(cfg) {
  return new S3Client({
    region: cfg.region || "us-east-1",
    credentials: {
      accessKeyId: String(cfg.accessKeyId || ""),
      secretAccessKey: String(cfg.secretAccessKey || ""),
    },
    endpoint: cfg.endpoint || undefined,
    forcePathStyle: !!cfg.forcePathStyle,
  });
}

/** @param {string} organizationId @param {string} filename */
function s3Key(organizationId, filename) {
  return `${organizationId}/${filename.replace(/^\//, "")}`;
}

async function headObject(client, bucket, key) {
  try {
    return await client.send(
      new HeadObjectCommand({ Bucket: bucket, Key: key }),
    );
  } catch (error) {
    const name = error?.name || error?.Code;
    if (
      name === "NotFound" ||
      name === "NoSuchKey" ||
      error?.$metadata?.httpStatusCode === 404
    ) {
      return null;
    }
    throw error;
  }
}

async function getObjectBuffer(client, bucket, key) {
  const res = await client.send(
    new GetObjectCommand({ Bucket: bucket, Key: key }),
  );
  if (!res.Body) throw new Error(`Empty body for s3://${bucket}/${key}`);
  const stream = res.Body;
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return {
    buffer: Buffer.concat(chunks),
    contentType: res.ContentType,
    contentLength: res.ContentLength,
  };
}

async function putObject(client, bucket, key, body, options = {}) {
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: options.contentType,
      ...(options.publicRead ? { ACL: "public-read" } : {}),
      ...(options.cacheControl ? { CacheControl: options.cacheControl } : {}),
    }),
  );
}

async function copyObjectSameEndpoint(
  client,
  bucket,
  sourceKey,
  destKey,
  options = {},
) {
  await client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      CopySource: `${bucket}/${sourceKey}`,
      Key: destKey,
      MetadataDirective: "REPLACE",
      ...(options.contentType ? { ContentType: options.contentType } : {}),
      ...(options.publicRead ? { ACL: "public-read" } : {}),
      ...(options.cacheControl ? { CacheControl: options.cacheControl } : {}),
    }),
  );
}

async function deleteObject(client, bucket, key) {
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/**
 * Copy one object source → dest. Uses server-side CopyObject when same
 * endpoint+bucket+credentials; otherwise Get+Put (cross-endpoint safe).
 */
async function transferObject({
  source,
  dest,
  organizationId,
  sourceFilename,
  destFilename,
  contentType,
  publicRead,
  dryRun,
}) {
  const srcKey = s3Key(organizationId, sourceFilename);
  const dstKey = s3Key(organizationId, destFilename);
  const opts = {
    contentType,
    publicRead,
    cacheControl: publicRead ? CACHE_PUBLIC : undefined,
  };

  const existing = await headObject(dest.client, dest.bucket, dstKey);
  if (existing) {
    return { skipped: true, reason: "dest-exists" };
  }

  if (dryRun) {
    return { skipped: false, dryRun: true };
  }

  const sameEndpoint =
    (source.endpoint || "") === (dest.endpoint || "") &&
    source.bucket === dest.bucket &&
    source.accessKeyId === dest.accessKeyId;

  if (sameEndpoint) {
    await copyObjectSameEndpoint(
      source.client,
      source.bucket,
      srcKey,
      dstKey,
      opts,
    );
  } else {
    const { buffer, contentType: ct } = await getObjectBuffer(
      source.client,
      source.bucket,
      srcKey,
    );
    await putObject(dest.client, dest.bucket, dstKey, buffer, {
      ...opts,
      contentType: contentType || ct,
    });
  }

  return { skipped: false };
}

// ---------------------------------------------------------------------------
// Path helpers (mirror packages/utils/file.ts)
// ---------------------------------------------------------------------------

function isPublicAssetPath(filename) {
  return String(filename).startsWith(PUBLIC_PREFIX);
}

function isScopedPrivateAssetPath(filename) {
  return (
    filename.startsWith("appointments/") || filename.startsWith("customers/")
  );
}

function isLibraryPublicCandidate(asset) {
  return (
    !asset.appointmentId &&
    !asset.customerId &&
    !isScopedPrivateAssetPath(asset.filename || "")
  );
}

function toPublicAssetPath(name) {
  const basename = String(name)
    .replace(/^public\//, "")
    .replace(/^private\//, "")
    .replace(/^\//, "");
  return `${PUBLIC_PREFIX}${basename}`;
}

function assetBasename(filename) {
  const parts = String(filename).split("/");
  return parts[parts.length - 1] || filename;
}

/** `public/photo.png` → `public/photo.png@md.webp` (original path recoverable). */
function buildImageVariantFilename(filename, sizeName) {
  return `${filename}@${sizeName}.webp`;
}

/** Raster only — skip SVG for WebP variants (GIF/animated WebP kept, resized with animation). */
function shouldGenerateImageVariants(mimeType, filename) {
  const mime = String(mimeType || "").toLowerCase();
  if (!mime.startsWith("image/")) return false;
  if (mime.includes("svg") || mime === "image/svg+xml") return false;
  if (filename) {
    const lower = String(filename).toLowerCase();
    if (lower.endsWith(".svg") || lower.endsWith(".svgz")) return false;
  }
  return true;
}

function isAnimatedImageMetadata(meta) {
  return (meta.pages ?? 1) > 1;
}

/** Resize to WebP; keep frames when source is animated. */
async function renderVariantWebp(input, width, animated) {
  let pipeline = sharp(input, { animated }).resize({
    width,
    withoutEnlargement: true,
  });
  if (!animated) {
    pipeline = pipeline.rotate();
  }
  return pipeline.webp({ quality: 80 }).toBuffer();
}

/** Native-dimension WebP for slots larger than the source. */
async function renderNativeWebp(input, animated) {
  let pipeline = sharp(input, { animated });
  if (!animated) {
    pipeline = pipeline.rotate();
  }
  return pipeline.webp({ quality: 80 }).toBuffer();
}

function targetFilenameForSync(asset) {
  if (isPublicAssetPath(asset.filename)) return asset.filename;
  if (isLibraryPublicCandidate(asset)) return toPublicAssetPath(asset.filename);
  return asset.filename;
}

/** Filenames to try when locating the blob (current, legacy, target, stripped public/). */
function sourceCandidateFilenames(asset, to) {
  /** @type {string[]} */
  const names = [];
  const add = (name) => {
    if (name && !names.includes(name)) names.push(name);
  };

  add(asset.filename);
  for (const legacy of asset.legacyFilenames ?? []) {
    add(legacy);
  }
  add(to);
  if (isPublicAssetPath(asset.filename)) {
    add(String(asset.filename).replace(/^public\//, ""));
  }
  if (isPublicAssetPath(to) && to !== asset.filename) {
    add(String(to).replace(/^public\//, ""));
  }

  return names;
}

// ---------------------------------------------------------------------------
// Concurrency pool
// ---------------------------------------------------------------------------

/**
 * @template T
 * @param {T[]} items
 * @param {number} concurrency
 * @param {(item: T, index: number) => Promise<void>} worker
 */
async function mapPool(items, concurrency, worker) {
  let index = 0;
  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (index < items.length) {
        const i = index++;
        await worker(items[i], i);
      }
    },
  );
  await Promise.all(runners);
}

// ---------------------------------------------------------------------------
// State (resume)
// ---------------------------------------------------------------------------

function loadState(stateFile) {
  if (!fs.existsSync(stateFile)) {
    return { version: 1, orgs: {} };
  }
  return JSON.parse(fs.readFileSync(stateFile, "utf8"));
}

function saveState(stateFile, state) {
  fs.writeFileSync(stateFile, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

function orgState(state, orgId) {
  if (!state.orgs[orgId]) {
    state.orgs[orgId] = {};
  }
  return state.orgs[orgId];
}

function phaseState(state, orgId, phase) {
  const o = orgState(state, orgId);
  if (!o[phase]) {
    o[phase] = {
      cursor: null,
      done: false,
      processed: 0,
      skipped: 0,
      failed: 0,
    };
  }
  return o[phase];
}

// ---------------------------------------------------------------------------
// Content rewrite
// ---------------------------------------------------------------------------

function buildLegacyPathReplacements(assets) {
  const pairs = [];
  for (const asset of assets) {
    if (!isPublicAssetPath(asset.filename)) continue;
    for (const legacy of asset.legacyFilenames ?? []) {
      if (!legacy || legacy === asset.filename) continue;
      pairs.push({ from: legacy, to: asset.filename });
      const base = assetBasename(legacy);
      if (base && base !== legacy) {
        pairs.push({ from: base, to: asset.filename });
      }
    }
  }
  return pairs.sort((a, b) => b.from.length - a.from.length);
}

function rewriteAssetRefsInText(text, replacements) {
  let next = text;
  for (const { from, to } of replacements) {
    const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(/assets/)${escaped}(?![\\w@./-])`, "g");
    next = next.replace(pattern, `$1${to}`);
  }
  return next;
}

function rewriteDocumentDeep(value, replacements) {
  if (typeof value === "string") {
    const next = rewriteAssetRefsInText(value, replacements);
    return { value: next, changed: next !== value };
  }
  if (Array.isArray(value)) {
    let changed = false;
    const items = value.map((item) => {
      const result = rewriteDocumentDeep(item, replacements);
      changed = changed || result.changed;
      return result.value;
    });
    return { value: items, changed };
  }
  if (value && typeof value === "object") {
    let changed = false;
    const next = {};
    for (const [key, child] of Object.entries(value)) {
      if (key === "_id") {
        next[key] = child;
        continue;
      }
      const result = rewriteDocumentDeep(child, replacements);
      changed = changed || result.changed;
      next[key] = result.value;
    }
    return { value: next, changed };
  }
  return { value, changed: false };
}

// ---------------------------------------------------------------------------
// Org resolution
// ---------------------------------------------------------------------------

async function resolveOrganizations(db, orgArg) {
  if (!orgArg) {
    const all = await db
      .collection(ORGS)
      .find({}, { projection: { _id: 1, slug: 1, name: 1 } })
      .toArray();
    return all.map((o) => ({
      _id: String(o._id),
      slug: o.slug,
      name: o.name,
    }));
  }

  const bySlug = await db.collection(ORGS).findOne({ slug: orgArg });
  if (bySlug) {
    return [{ _id: String(bySlug._id), slug: bySlug.slug, name: bySlug.name }];
  }

  const filter = ObjectId.isValid(orgArg)
    ? { _id: { $in: [orgArg, new ObjectId(orgArg)] } }
    : { _id: orgArg };
  const byId = await db.collection(ORGS).findOne(filter);
  if (!byId) {
    throw new Error(`Organization not found: ${orgArg}`);
  }
  return [{ _id: String(byId._id), slug: byId.slug, name: byId.name }];
}

// ---------------------------------------------------------------------------
// Phases
// ---------------------------------------------------------------------------

async function phaseSync({
  db,
  org,
  source,
  dest,
  concurrency,
  batchSize,
  dryRun,
  state,
  stateFile,
}) {
  const orgId = org._id;
  const ps = phaseState(state, orgId, "sync");
  if (ps.done) {
    log("info", `[${org.slug}] sync already done`, { processed: ps.processed });
    return;
  }

  log("info", `[${org.slug}] sync start`, {
    cursor: ps.cursor,
    destBucket: dest.bucket,
    destEndpoint: dest.endpoint || "(default)",
  });

  for (;;) {
    const filter = {
      organizationId: orgId,
      ...(ps.cursor ? { _id: { $gt: ps.cursor } } : {}),
    };

    const batch = await db
      .collection(ASSETS)
      .find(filter)
      .sort({ _id: 1 })
      .limit(batchSize)
      .toArray();

    if (!batch.length) break;

    log("info", `[${org.slug}] sync batch`, {
      size: batch.length,
      from: batch[0]._id,
      to: batch[batch.length - 1]._id,
    });

    await mapPool(batch, concurrency, async (asset) => {
      const to = targetFilenameForSync(asset);
      const publicRead = isPublicAssetPath(to);
      const candidates = sourceCandidateFilenames(asset, to);

      try {
        let from = null;
        for (const candidate of candidates) {
          const head = await headObject(
            source.client,
            source.bucket,
            s3Key(orgId, candidate),
          );
          if (head) {
            from = candidate;
            break;
          }
        }

        if (!from) {
          const destHead = await headObject(
            dest.client,
            dest.bucket,
            s3Key(orgId, to),
          );
          if (destHead) {
            ps.skipped += 1;
            log("debug", `[${org.slug}] sync skip`, {
              assetId: asset._id,
              to,
              reason: "dest-exists",
              tried: candidates,
            });
            return;
          }

          log("warn", `[${org.slug}] missing source object`, {
            assetId: asset._id,
            filename: asset.filename,
            tried: candidates,
          });
          ps.skipped += 1;
          return;
        }

        const result = await transferObject({
          source,
          dest,
          organizationId: orgId,
          sourceFilename: from,
          destFilename: to,
          contentType: asset.mimeType,
          publicRead,
          dryRun,
        });

        if (result.skipped) {
          ps.skipped += 1;
          log("debug", `[${org.slug}] sync skip`, {
            assetId: asset._id,
            from,
            to,
            reason: result.reason,
          });
        } else {
          ps.processed += 1;
          log("info", `[${org.slug}] sync copied`, {
            assetId: asset._id,
            from,
            to,
            dryRun: !!result.dryRun,
          });
        }
      } catch (error) {
        ps.failed += 1;
        log("error", `[${org.slug}] sync failed`, {
          assetId: asset._id,
          filename: asset.filename,
          to,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    });

    ps.cursor = String(batch[batch.length - 1]._id);
    saveState(stateFile, state);

    if (batch.length < batchSize) break;
  }

  ps.done = true;
  saveState(stateFile, state);
  log("info", `[${org.slug}] sync done`, {
    processed: ps.processed,
    skipped: ps.skipped,
    failed: ps.failed,
  });
}

/** Update Mongo library asset filenames to public/ (separate from S3 sync). */
async function phaseRewriteAssets({
  db,
  org,
  concurrency,
  batchSize,
  dryRun,
  state,
  stateFile,
}) {
  const orgId = org._id;
  const ps = phaseState(state, orgId, "rewrite-assets");
  if (ps.done) {
    log("info", `[${org.slug}] rewrite-assets already done`, {
      processed: ps.processed,
    });
    return;
  }

  log("info", `[${org.slug}] rewrite-assets start`, { cursor: ps.cursor });

  for (;;) {
    const filter = {
      organizationId: orgId,
      filename: {
        $not: { $regex: /^(public|appointments|customers)\// },
      },
      $and: [
        {
          $or: [
            { appointmentId: { $exists: false } },
            { appointmentId: null },
          ],
        },
        {
          $or: [{ customerId: { $exists: false } }, { customerId: null }],
        },
      ],
      ...(ps.cursor ? { _id: { $gt: ps.cursor } } : {}),
    };

    const batch = await db
      .collection(ASSETS)
      .find(filter)
      .sort({ _id: 1 })
      .limit(batchSize)
      .toArray();

    if (!batch.length) break;

    log("info", `[${org.slug}] rewrite-assets batch`, {
      size: batch.length,
      from: batch[0]._id,
      to: batch[batch.length - 1]._id,
    });

    await mapPool(batch, concurrency, async (asset) => {
      if (!isLibraryPublicCandidate(asset)) {
        ps.skipped += 1;
        return;
      }

      const from = asset.filename;
      const to = toPublicAssetPath(from);
      if (to === from) {
        ps.skipped += 1;
        return;
      }

      try {
        if (dryRun) {
          ps.processed += 1;
          log("info", `[${org.slug}] rewrite-assets dry-run`, {
            assetId: asset._id,
            from,
            to,
          });
          return;
        }

        await db.collection(ASSETS).updateOne(
          { _id: asset._id, organizationId: orgId },
          {
            $set: {
              filename: to,
              ...(shouldGenerateImageVariants(asset.mimeType, to) &&
              asset.variants?.status !== "ready"
                ? { variants: { status: "pending" } }
                : {}),
            },
            $addToSet: { legacyFilenames: from },
          },
        );

        ps.processed += 1;
        log("info", `[${org.slug}] rewrite-assets updated`, {
          assetId: asset._id,
          from,
          to,
        });
      } catch (error) {
        ps.failed += 1;
        log("error", `[${org.slug}] rewrite-assets failed`, {
          assetId: asset._id,
          from,
          to,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    });

    ps.cursor = String(batch[batch.length - 1]._id);
    saveState(stateFile, state);

    if (batch.length < batchSize) break;
  }

  ps.done = true;
  saveState(stateFile, state);
  log("info", `[${org.slug}] rewrite-assets done`, {
    processed: ps.processed,
    skipped: ps.skipped,
    failed: ps.failed,
  });
}

/** Mongo filter for library/public raster images that may need WebP variants. */
function variantsCandidateFilter(orgId, cursor, { force = false } = {}) {
  /** @type {Record<string, unknown>} */
  const filter = {
    organizationId: orgId,
    mimeType: { $regex: /^image\/(?!svg)/i },
    filename: { $not: { $regex: /\.svgz?$/i } },
    $and: [
      {
        $or: [
          { filename: { $regex: /^public\// } },
          {
            filename: {
              $not: { $regex: /^(public|appointments|customers)\// },
            },
            $and: [
              {
                $or: [
                  { appointmentId: { $exists: false } },
                  { appointmentId: null },
                ],
              },
              {
                $or: [
                  { customerId: { $exists: false } },
                  { customerId: null },
                ],
              },
            ],
          },
        ],
      },
    ],
    ...(cursor ? { _id: { $gt: cursor } } : {}),
  };

  if (!force) {
    filter.$and.push({
      $or: [
        { variants: { $exists: false } },
        { "variants.status": { $ne: "ready" } },
      ],
    });
  }

  return filter;
}

async function phaseVariants({
  db,
  org,
  source,
  dest,
  concurrency,
  batchSize,
  dryRun,
  force,
  state,
  stateFile,
}) {
  const orgId = org._id;
  const ps = phaseState(state, orgId, "variants");
  if (ps.done) {
    log("info", `[${org.slug}] variants already done`, {
      processed: ps.processed,
    });
    return;
  }

  log("info", `[${org.slug}] variants start`, {
    cursor: ps.cursor,
    force: !!force,
  });

  for (;;) {
    const filter = variantsCandidateFilter(orgId, ps.cursor, { force: !!force });

    const batch = await db
      .collection(ASSETS)
      .find(filter)
      .sort({ _id: 1 })
      .limit(batchSize)
      .toArray();

    if (!batch.length) break;

    log("info", `[${org.slug}] variants batch`, { size: batch.length });

    await mapPool(batch, concurrency, async (asset) => {
      const to = targetFilenameForSync(asset);

      try {
        if (!isPublicAssetPath(to)) {
          ps.skipped += 1;
          return;
        }

        if (
          (!force && asset.variants?.status === "ready") ||
          !shouldGenerateImageVariants(asset.mimeType, to)
        ) {
          ps.skipped += 1;
          return;
        }

        const candidates = sourceCandidateFilenames(asset, to);
        let buffer = null;
        let fromKey = null;

        for (const candidate of [to, ...candidates]) {
          const key = s3Key(orgId, candidate);
          for (const store of [dest, source]) {
            try {
              const got = await getObjectBuffer(
                store.client,
                store.bucket,
                key,
              );
              buffer = got.buffer;
              fromKey = `${store.bucket}/${key}`;
              break;
            } catch {
              // try next store / candidate
            }
          }
          if (buffer) break;
        }

        if (!buffer) {
          log("warn", `[${org.slug}] variants missing original`, {
            assetId: asset._id,
            filename: asset.filename,
            to,
            tried: candidates,
          });
          ps.skipped += 1;
          return;
        }

        const meta = await sharp(buffer, { animated: true }).metadata();
        const animated = isAnimatedImageMetadata(meta);
        const sourceWidth = meta.width ?? 0;
        /** @type {Record<string, string>} */
        const widths = {};
        const nativeOutput = dryRun
          ? null
          : await renderNativeWebp(buffer, animated);

        for (const { name, width } of IMAGE_VARIANT_SIZES) {
          const variantFilename = buildImageVariantFilename(to, name);
          const variantKey = s3Key(orgId, variantFilename);
          const oversized = sourceWidth > 0 && width > sourceWidth;
          const existing =
            !force &&
            (await headObject(dest.client, dest.bucket, variantKey));

          if (!existing) {
            if (dryRun) {
              log("info", `[${org.slug}] variants dry-run`, {
                assetId: asset._id,
                variantFilename,
                oversized,
                animated,
              });
            } else {
              const output = oversized
                ? nativeOutput
                : await renderVariantWebp(buffer, width, animated);

              await putObject(dest.client, dest.bucket, variantKey, output, {
                contentType: "image/webp",
                publicRead: true,
                cacheControl: CACHE_PUBLIC,
              });
            }
          }

          widths[name] = variantFilename;
        }

        if (!dryRun) {
          await db.collection(ASSETS).updateOne(
            { _id: asset._id, organizationId: orgId },
            {
              $set: {
                variants: {
                  status: "ready",
                  widths,
                  ...(sourceWidth > 0 ? { sourceWidth } : {}),
                  ...(animated ? { animated: true } : {}),
                },
              },
            },
          );
        }

        ps.processed += 1;
        log("info", `[${org.slug}] variants ready`, {
          assetId: asset._id,
          fromKey,
          to,
          sourceWidth,
          widths: Object.keys(widths),
          animated,
        });
      } catch (error) {
        ps.failed += 1;
        const message = error instanceof Error ? error.message : String(error);
        log("error", `[${org.slug}] variants failed`, {
          assetId: asset._id,
          error: message,
        });
        if (!dryRun) {
          await db.collection(ASSETS).updateOne(
            { _id: asset._id, organizationId: orgId },
            {
              $set: {
                variants: { status: "failed", error: message },
              },
            },
          );
        }
      }
    });

    ps.cursor = String(batch[batch.length - 1]._id);
    saveState(stateFile, state);
    if (batch.length < batchSize) break;
  }

  // Mark done when a full scan found nothing left to process.
  const remaining = await db.collection(ASSETS).countDocuments(
    variantsCandidateFilter(orgId, null, { force: false }),
  );
  if (remaining === 0 || dryRun) {
    ps.done = true;
  } else {
    ps.cursor = null;
    log("warn", `[${org.slug}] variants incomplete; will retry remaining`, {
      remaining,
      failed: ps.failed,
    });
  }

  saveState(stateFile, state);
  log("info", `[${org.slug}] variants pass done`, {
    processed: ps.processed,
    skipped: ps.skipped,
    failed: ps.failed,
    done: ps.done,
  });
}

async function phaseRewriteContent({
  db,
  org,
  batchSize,
  dryRun,
  state,
  stateFile,
}) {
  const orgId = org._id;
  const ps = phaseState(state, orgId, "rewrite-content");
  if (ps.done) {
    log("info", `[${org.slug}] rewrite-content already done`);
    return;
  }

  const migrated = await db
    .collection(ASSETS)
    .find({
      organizationId: orgId,
      filename: { $regex: /^public\// },
      legacyFilenames: { $exists: true, $ne: [] },
    })
    .project({ filename: 1, legacyFilenames: 1 })
    .toArray();

  const replacements = buildLegacyPathReplacements(migrated);
  if (!replacements.length) {
    log("info", `[${org.slug}] rewrite-content: no legacy mappings`);
    ps.done = true;
    saveState(stateFile, state);
    return;
  }

  log("info", `[${org.slug}] rewrite-content start`, {
    mappings: replacements.length,
  });

  let collectionIndex = ps.collectionIndex || 0;
  let cursor = ps.cursor || null;

  while (collectionIndex < REWRITE_COLLECTIONS.length) {
    const collectionName = REWRITE_COLLECTIONS[collectionIndex];
    log("info", `[${org.slug}] rewrite collection`, {
      collectionName,
      cursor,
    });

    for (;;) {
      const filter = {
        organizationId: orgId,
        ...(cursor ? { _id: { $gt: cursor } } : {}),
      };

      const batch = await db
        .collection(collectionName)
        .find(filter)
        .sort({ _id: 1 })
        .limit(batchSize)
        .toArray();

      if (!batch.length) break;

      for (const doc of batch) {
        const { value, changed } = rewriteDocumentDeep(doc, replacements);
        if (!changed) continue;

        if (dryRun) {
          ps.skipped += 1;
          log("info", `[${org.slug}] rewrite dry-run`, {
            collectionName,
            id: doc._id,
          });
          continue;
        }

        const { _id, ...rest } = value;
        await db
          .collection(collectionName)
          .replaceOne(
            { _id: doc._id, organizationId: orgId },
            { ...rest, _id: doc._id, organizationId: orgId },
          );
        ps.processed += 1;
        log("info", `[${org.slug}] rewritten`, {
          collectionName,
          id: doc._id,
        });
      }

      cursor = String(batch[batch.length - 1]._id);
      ps.cursor = cursor;
      ps.collectionIndex = collectionIndex;
      saveState(stateFile, state);

      if (batch.length < batchSize) break;
    }

    collectionIndex += 1;
    cursor = null;
    ps.cursor = null;
    ps.collectionIndex = collectionIndex;
    saveState(stateFile, state);
  }

  ps.done = true;
  saveState(stateFile, state);
  log("info", `[${org.slug}] rewrite-content done`, {
    processed: ps.processed,
  });
}

async function phaseCleanupLegacy({
  db,
  org,
  source,
  dest,
  concurrency,
  batchSize,
  dryRun,
  cleanupSource,
  state,
  stateFile,
}) {
  const orgId = org._id;
  const ps = phaseState(state, orgId, "cleanup-legacy");
  if (ps.done) {
    log("info", `[${org.slug}] cleanup-legacy already done`);
    return;
  }

  log("info", `[${org.slug}] cleanup-legacy start`, {
    cleanupSource,
    cursor: ps.cursor,
  });

  for (;;) {
    const filter = {
      organizationId: orgId,
      filename: { $regex: /^public\// },
      legacyFilenames: { $exists: true, $ne: [] },
      ...(ps.cursor ? { _id: { $gt: ps.cursor } } : {}),
    };

    const batch = await db
      .collection(ASSETS)
      .find(filter)
      .sort({ _id: 1 })
      .limit(batchSize)
      .toArray();

    if (!batch.length) break;

    await mapPool(batch, concurrency, async (asset) => {
      const legacy = asset.legacyFilenames ?? [];
      for (const oldName of legacy) {
        try {
          if (dryRun) {
            log("info", `[${org.slug}] cleanup dry-run`, {
              assetId: asset._id,
              oldName,
            });
            continue;
          }

          // Prefer deleting from dest; optionally source too.
          const destKey = s3Key(orgId, oldName);
          const destHead = await headObject(dest.client, dest.bucket, destKey);
          if (destHead) {
            // Don't delete dest if it's somehow the same as current public key
            if (oldName !== asset.filename) {
              await deleteObject(dest.client, dest.bucket, destKey);
              log("info", `[${org.slug}] deleted dest legacy`, {
                assetId: asset._id,
                oldName,
              });
            }
          }

          if (cleanupSource) {
            const sameStore =
              (source.endpoint || "") === (dest.endpoint || "") &&
              source.bucket === dest.bucket;
            if (!sameStore || oldName !== asset.filename) {
              const srcKey = s3Key(orgId, oldName);
              const srcHead = await headObject(
                source.client,
                source.bucket,
                srcKey,
              );
              if (srcHead) {
                await deleteObject(source.client, source.bucket, srcKey);
                log("info", `[${org.slug}] deleted source legacy`, {
                  assetId: asset._id,
                  oldName,
                });
              }
            }
          }
        } catch (error) {
          log("warn", `[${org.slug}] cleanup failed for key`, {
            assetId: asset._id,
            oldName,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      if (!dryRun) {
        await db
          .collection(ASSETS)
          .updateOne(
            { _id: asset._id, organizationId: orgId },
            { $unset: { legacyFilenames: "" } },
          );
      }
      ps.processed += 1;
    });

    ps.cursor = String(batch[batch.length - 1]._id);
    saveState(stateFile, state);
    if (batch.length < batchSize) break;
  }

  ps.done = true;
  saveState(stateFile, state);
  log("info", `[${org.slug}] cleanup-legacy done`, {
    processed: ps.processed,
  });
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  loadEnvIfPresent(REPO_ROOT);
  loadEnvIfPresent(path.join(REPO_ROOT, "apps/admin"));
  loadEnvIfPresent(path.join(REPO_ROOT, "apps/job-processor"));
  if (args.envFile) {
    loadEnvFile(String(args.envFile));
  }

  const mongoUri = process.env.MONGODB_URI;
  const mongoDb = process.env.MONGODB_DB || "hacado";
  if (!mongoUri) {
    throw new Error("MONGODB_URI is required (set in env file)");
  }

  const sourceCfg = {
    region: args.sourceRegion || process.env.S3_REGION || "us-east-1",
    accessKeyId:
      args.sourceAccessKey || process.env.S3_ACCESS_KEY || "",
    secretAccessKey:
      args.sourceSecretKey || process.env.S3_SECRET_KEY || "",
    endpoint:
      args.sourceEndpoint != null
        ? String(args.sourceEndpoint)
        : process.env.S3_ENDPOINT || "",
    bucket: args.sourceBucket || process.env.S3_BUCKET || "assets",
    forcePathStyle:
      args.sourceForcePathStyle != null
        ? !!args.sourceForcePathStyle
        : process.env.S3_FORCE_PATH_STYLE === "true",
  };

  const destCfg = {
    region: args.destRegion || sourceCfg.region,
    accessKeyId: args.destAccessKey || sourceCfg.accessKeyId,
    secretAccessKey: args.destSecretKey || sourceCfg.secretAccessKey,
    endpoint:
      args.destEndpoint != null
        ? String(args.destEndpoint)
        : sourceCfg.endpoint,
    bucket: args.destBucket || sourceCfg.bucket,
    forcePathStyle:
      args.destForcePathStyle != null
        ? !!args.destForcePathStyle
        : sourceCfg.forcePathStyle,
  };

  const source = {
    ...sourceCfg,
    client: createS3Client(sourceCfg),
  };
  const dest = {
    ...destCfg,
    client: createS3Client(destCfg),
  };

  let phases;
  if (args.phase === "all") {
    phases = ["sync", "rewrite-assets", "variants", "rewrite-content"];
    if (args.includeCleanup) phases.push("cleanup-legacy");
  } else {
    const requested = String(args.phase)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const name of requested) {
      if (!PHASES.includes(name)) {
        throw new Error(
          `Unknown phase "${name}". Use: ${PHASES.join(" | ")} | all (comma-separated ok)`,
        );
      }
    }
    phases = [...new Set(requested)];
  }

  /** @type {string[]} */
  const skipPhases = Array.isArray(args.skipPhases) ? args.skipPhases : [];
  for (const skipped of skipPhases) {
    if (!PHASES.includes(skipped)) {
      throw new Error(
        `Unknown --skip-phase "${skipped}". Use: ${PHASES.join(" | ")}`,
      );
    }
  }

  if (skipPhases.length) {
    const before = phases;
    phases = phases.filter((p) => !skipPhases.includes(p));
    log("info", "Skipped phases", {
      skip: skipPhases,
      before,
      after: phases,
    });
  }

  if (!phases.length) {
    throw new Error("No phases left to run after --skip-phase");
  }

  log("info", "migrate-assets starting", {
    mongoDb,
    org: args.org || "(all)",
    phases,
    skipPhases,
    concurrency: args.concurrency,
    batchSize: args.batchSize,
    dryRun: args.dryRun,
    force: !!args.force,
    sourceBucket: source.bucket,
    sourceEndpoint: source.endpoint || "(aws default)",
    destBucket: dest.bucket,
    destEndpoint: dest.endpoint || "(aws default)",
    stateFile: args.stateFile,
  });

  const state = args.force
    ? { version: 1, orgs: {} }
    : loadState(String(args.stateFile));
  if (args.force) {
    log("info", "Ignoring resume state (--force)", {
      stateFile: args.stateFile,
    });
  }
  const client = new MongoClient(mongoUri);
  await client.connect();
  const db = client.db(mongoDb);

  try {
    const orgs = await resolveOrganizations(
      db,
      args.org ? String(args.org) : null,
    );
    log("info", `Organizations to process: ${orgs.length}`);

    for (const org of orgs) {
      log("info", `=== Organization ${org.slug || org._id} (${org._id}) ===`);

      for (const phase of phases) {
        const ctx = {
          db,
          org,
          source,
          dest,
          concurrency: Number(args.concurrency),
          batchSize: Number(args.batchSize),
          dryRun: !!args.dryRun,
          force: !!args.force,
          cleanupSource: !!args.cleanupSource,
          state,
          stateFile: String(args.stateFile),
        };

        if (phase === "sync") await phaseSync(ctx);
        else if (phase === "rewrite-assets") await phaseRewriteAssets(ctx);
        else if (phase === "variants") await phaseVariants(ctx);
        else if (phase === "rewrite-content") await phaseRewriteContent(ctx);
        else if (phase === "cleanup-legacy") await phaseCleanupLegacy(ctx);
      }
    }

    log("info", "migrate-assets finished");
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
