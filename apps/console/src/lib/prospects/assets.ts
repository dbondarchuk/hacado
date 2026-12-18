import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { Db } from "mongodb";
import { randomUUID } from "node:crypto";
import type { Prospect, ProspectDemo } from "../types";
import { prospectsDatabase } from "./database";

export const MAX_ASSET_SIZE = 10 * 1024 * 1024;
export type ProspectAsset = {
  _id: string;
  prospectId: string;
  kind: "logo" | "additional";
  name: string;
  contentType: string;
  size: number;
  key: string;
  url: string;
  createdAt: Date;
};

function referencesUrl(value: unknown, url: string): boolean {
  if (typeof value === "string") return value.includes(url);
  if (Array.isArray(value)) {
    return value.some((item) => referencesUrl(item, url));
  }

  if (value && typeof value === "object") {
    return Object.values(value).some((item) => referencesUrl(item, url));
  }

  return false;
}

export function assetContentType(data: Uint8Array): string | null {
  const b = Buffer.from(data);
  if (
    b.length >= 8 &&
    b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return "image/png";
  }

  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    b.length >= 12 &&
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  if (
    b.length >= 6 &&
    ["GIF87a", "GIF89a"].includes(b.toString("ascii", 0, 6))
  ) {
    return "image/gif";
  }

  if (b.length >= 5 && b.toString("ascii", 0, 5) === "%PDF-") {
    return "application/pdf";
  }

  return null;
}

let client: S3Client | undefined;

function storage() {
  const bucket = process.env.PROSPECTS_S3_BUCKET;
  if (!bucket) throw new Error("PROSPECTS_S3_BUCKET is required");

  const accessKeyId = process.env.PROSPECTS_S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.PROSPECTS_S3_SECRET_ACCESS_KEY;
  if (!!accessKeyId !== !!secretAccessKey) {
    throw new Error("Both prospect S3 credentials are required");
  }

  client ??= new S3Client({
    region: process.env.PROSPECTS_S3_REGION || "us-east-1",
    endpoint: process.env.PROSPECTS_S3_ENDPOINT || undefined,
    forcePathStyle: process.env.PROSPECTS_S3_FORCE_PATH_STYLE === "true",
    ...(accessKeyId && secretAccessKey
      ? {
          credentials: {
            accessKeyId,
            secretAccessKey,
            ...(process.env.PROSPECTS_S3_SESSION_TOKEN
              ? { sessionToken: process.env.PROSPECTS_S3_SESSION_TOKEN }
              : {}),
          },
        }
      : {}),
  });

  return { client, bucket };
}

export class ProspectAssetsService {
  constructor(private readonly db: Db) {}
  private get assets() {
    return this.db.collection<ProspectAsset>("prospect_assets");
  }
  async list(prospectId: string) {
    return this.assets.find({ prospectId }).sort({ createdAt: -1 }).toArray();
  }
  async get(id: string) {
    return this.assets.findOne({ _id: id });
  }
  async rename(prospectId: string, id: string, name: string) {
    const sanitized = name
      .replace(/[\x00-\x1f\x7f/\\]/g, "_")
      .trim()
      .slice(0, 200);

    if (!sanitized) throw new Error("File name is required");

    const result = await this.assets.updateOne(
      { _id: id, prospectId },
      { $set: { name: sanitized } },
    );

    return !!result.matchedCount;
  }
  async upload(
    prospectId: string,
    kind: ProspectAsset["kind"],
    name: string,
    bytes: Uint8Array,
    publicOrigin: string,
  ) {
    if (
      !(await this.db
        .collection<Prospect>("prospects")
        .findOne({ _id: prospectId, deleting: { $ne: true } }))
    ) {
      throw new Error("Prospect not found");
    }

    if (!bytes.length || bytes.length > MAX_ASSET_SIZE) {
      throw new Error("File must be between 1 byte and 10 MB");
    }

    const detected = assetContentType(bytes);
    if (kind === "logo" && !detected?.startsWith("image/")) {
      throw new Error("Logos must be PNG, JPEG, WebP or GIF images");
    }

    const contentType = detected || "application/octet-stream";
    const id = randomUUID();
    const key = `prospects/${prospectId}/${id}`;
    const url = contentType.startsWith("image/")
      ? `${publicOrigin}/public/assets/${id}`
      : `${publicOrigin}/api/prospects/${prospectId}/assets/${id}`;

    const asset: ProspectAsset = {
      _id: id,
      prospectId,
      kind,
      name: name.replace(/[\x00-\x1f\x7f/\\]/g, "_").slice(0, 200) || "asset",
      contentType,
      size: bytes.length,
      key,
      url,
      createdAt: new Date(),
    };

    const { client, bucket } = storage();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: bytes,
        ContentType: contentType,
      }),
    );

    try {
      await this.assets.insertOne(asset);
      if (contentType.startsWith("image/")) {
        if (kind === "logo") {
          await this.db
            .collection<Prospect>("prospects")
            .updateOne(
              { _id: prospectId, deleting: { $ne: true } },
              { $set: { logoUrl: url, updatedAt: new Date() } },
            );
        }

        await this.db.collection<ProspectDemo>("prospect_demos").updateMany(
          { prospectId, deleting: { $ne: true } },
          {
            $set: {
              pendingImageChanges: true,
              updatedAt: new Date(),
            },
            $inc: { revision: 1 },
          },
        );
      }

      if (
        !(await this.db
          .collection<Prospect>("prospects")
          .findOne({ _id: prospectId, deleting: { $ne: true } }))
      ) {
        throw new Error("Prospect not found");
      }
    } catch (error) {
      await this.assets.deleteOne({ _id: id });
      await client
        .send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
        .catch(() => {});

      throw error;
    }

    return asset;
  }
  async read(asset: ProspectAsset) {
    const { client, bucket } = storage();
    const result = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: asset.key }),
    );

    if (!result.Body) throw new Error("File not found");

    return result.Body.transformToByteArray();
  }

  async delete(prospectId: string, id: string) {
    const asset = await this.assets.findOne({ _id: id, prospectId });
    if (!asset) return "not-found" as const;

    const prospect = await this.db
      .collection<Prospect>("prospects")
      .findOne({ _id: prospectId });

    if (!prospect) return "not-found" as const;

    const demos = await this.db
      .collection<ProspectDemo>("prospect_demos")
      .find({ prospectId })
      .toArray();

    const isLogo = asset.kind === "logo" && prospect.logoUrl === asset.url;

    if (
      demos.some((demo) =>
        referencesUrl([demo.draft, demo.published], asset.url),
      )
    ) {
      return "in-use" as const;
    }

    const { client, bucket } = storage();
    await client.send(
      new DeleteObjectCommand({ Bucket: bucket, Key: asset.key }),
    );

    if (isLogo) {
      await this.db
        .collection<Prospect>("prospects")
        .updateOne(
          { _id: prospectId, logoUrl: asset.url },
          { $unset: { logoUrl: "" } },
        );
    }

    if (asset.contentType.startsWith("image/")) {
      await this.db.collection<ProspectDemo>("prospect_demos").updateMany(
        { prospectId },
        {
          $set: { pendingImageChanges: true, updatedAt: new Date() },
          $inc: { revision: 1 },
        },
      );
    }

    await this.assets.deleteOne({ _id: id, prospectId });
    return "deleted" as const;
  }

  async deleteAll(prospectId: string) {
    const assets = await this.list(prospectId);
    if (!assets.length) return;

    const { client, bucket } = storage();
    for (const asset of assets) {
      await client.send(
        new DeleteObjectCommand({ Bucket: bucket, Key: asset.key }),
      );

      await this.assets.deleteOne({ _id: asset._id, prospectId });
    }
  }
}

export async function getProspectAssetsService() {
  return new ProspectAssetsService(await prospectsDatabase());
}
