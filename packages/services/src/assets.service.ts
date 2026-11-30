import { getDbClient, getDbConnection } from "./database";

import { IAssetsStorage } from "@hacado/types/apps";
import { Asset, AssetEntity, AssetUpdate } from "@hacado/types/assets";
import {
  AssetTotalSizeLimitReachedError,
  BillingPlanTier,
  FREE_TIER_LIMITS,
} from "@hacado/types/billing";
import { Query, WithTotal } from "@hacado/types/database";
import type {
  AssetCreatedPayload,
  AssetDeletedPayload,
  AssetUpdatedPayload,
  EventSource,
} from "@hacado/types/events";
import {
  ASSET_CREATED_EVENT_TYPE,
  ASSET_DELETED_EVENT_TYPE,
  ASSET_UPDATED_EVENT_TYPE,
} from "@hacado/types/events";
import {
  IAssetsService,
  IConfigurationService,
  IEventService,
  IJobService,
  IOrganizationService,
} from "@hacado/types/services";
import {
  isLibraryPublicCandidate,
  isPublicAssetPath,
  isScopedPrivateAssetPath,
  parsePublicImageVariantPath,
  shouldGenerateImageVariants,
  toPrivateLibraryAssetPath,
  toPublicAssetPath,
} from "@hacado/utils/file";
import { buildSearchQuery } from "@hacado/utils/query";
import { escapeRegex } from "@hacado/utils/string";
import { createHash } from "crypto";
import { DateTime } from "luxon";
import { ClientSession, Filter, ObjectId, Sort } from "mongodb";
import { Readable } from "stream";
import { resolvePlanTierFromOrganization } from "./billing/subscription-entitlements";
import { BaseService } from "./services/base.service";

import {
  APPOINTMENTS_COLLECTION_NAME,
  ASSETS_COLLECTION_NAME,
  CUSTOMERS_COLLECTION_NAME,
} from "./collections";

async function getFileHash(file: File): Promise<string> {
  const hash = createHash("sha256");

  // Convert the file.stream() (Web ReadableStream) into a Node stream
  const nodeStream = Readable.fromWeb(file.stream() as any);

  return new Promise<string>((resolve, reject) => {
    nodeStream.on("data", (chunk) => hash.update(chunk));
    nodeStream.on("end", () => resolve(hash.digest("hex")));
    nodeStream.on("error", reject);
  });
}

export class AssetsService extends BaseService implements IAssetsService {
  public constructor(
    organizationId: string,
    protected readonly configurationService: IConfigurationService,
    protected readonly storage: IAssetsStorage,
    protected readonly eventService: IEventService,
    private readonly organizationService: IOrganizationService,
    private readonly jobService: IJobService,
  ) {
    super("AssetsService", organizationId);
  }

  private async assertFreeTierAssetsTotalLimit(
    nextFileSizeBytes: number,
    session?: ClientSession,
  ): Promise<void> {
    const logger = this.loggerFactory("assertFreeTierAssetsTotalLimit");
    logger.debug(
      { nextFileSizeBytes },
      "Asserting free tier assets total limit",
    );

    const organization = await this.organizationService.getOrganization();
    const planTier = resolvePlanTierFromOrganization(organization);
    if (planTier !== BillingPlanTier.Free) {
      logger.debug(
        "Free tier assets total limit not enforced for non-free plan tier",
      );

      return;
    }

    const db = await getDbConnection();
    const [res] = await db
      .collection<AssetEntity>(ASSETS_COLLECTION_NAME)
      .aggregate(
        [
          { $match: { organizationId: this.organizationId } },
          { $group: { _id: null, total: { $sum: "$size" } } },
        ],
        session ? { session } : undefined,
      )
      .toArray();

    const totalBytes = (res?.total as number | undefined) ?? 0;
    if (totalBytes + nextFileSizeBytes > FREE_TIER_LIMITS.assetsTotalSize) {
      logger.error(
        { totalBytes, nextFileSizeBytes },
        "Free tier assets total limit reached",
      );

      throw new AssetTotalSizeLimitReachedError(
        FREE_TIER_LIMITS.assetsTotalSize,
      );
    }

    logger.debug(
      { totalBytes, nextFileSizeBytes },
      "Free tier assets total limit not reached",
    );
  }

  public async getAsset(id: string): Promise<Asset | null> {
    const logger = this.loggerFactory("getAsset");
    logger.debug({ assetId: id }, "Getting asset by id");

    const db = await getDbConnection();
    const assets = db.collection<AssetEntity>(ASSETS_COLLECTION_NAME);

    const asset = (await assets
      .aggregate([
        {
          $match: {
            _id: id,
            organizationId: this.organizationId,
          },
        },
        ...this.aggregateJoin,
      ])
      .next()) as Asset | null;

    if (!asset) {
      logger.warn({ assetId: id }, "Asset not found");
    } else {
      logger.debug(
        {
          assetId: id,
          fileName: asset.filename,
          fileSize: asset.size,
          fileType: asset.mimeType,
        },
        "Asset found",
      );
    }

    return asset;
  }

  public async getAssets(
    query: Query & {
      accept?: string[];
      customerId?: string | string[];
      appointmentId?: string | string[];
      appId?: string;
      isPrivate?: boolean[];
    },
  ): Promise<WithTotal<Asset>> {
    const logger = this.loggerFactory("getAssets");
    logger.debug({ query }, "Getting assets with query");

    const db = await getDbConnection();

    const sort: Sort = query.sort?.reduce(
      (prev, curr) => ({
        ...prev,
        [curr.id]: curr.desc ? -1 : 1,
      }),
      {},
    ) || { uploadedAt: -1 };

    const filter: Filter<Asset> = {
      organizationId: this.organizationId,
    };

    if (query.search) {
      const $regex = new RegExp(escapeRegex(query.search), "i");
      const queries = buildSearchQuery<Asset>(
        { $regex },
        "filename",
        "mimeType",
        "description",
      );

      filter.$or = queries;
    }

    if (query.accept?.length) {
      filter.$and = [
        {
          $or: query.accept
            .filter((accept) => !!accept)
            .map((accept) => ({
              mimeType: {
                $regex: `^${accept.replaceAll("*", ".*")}$`,
              },
            })),
        },
      ];
    }

    if (query.customerId) {
      filter["customer._id"] = {
        $in: Array.isArray(query.customerId)
          ? query.customerId
          : [query.customerId],
      };
    }

    if (query.appointmentId) {
      filter.appointmentId = {
        $in: Array.isArray(query.appointmentId)
          ? query.appointmentId
          : [query.appointmentId],
      };
    }

    if (query.isPrivate?.length) {
      const wantPublic = query.isPrivate.includes(false);
      const wantPrivate = query.isPrivate.includes(true);

      if (wantPublic && !wantPrivate) {
        filter.filename = { $regex: /^public\// };
      } else if (wantPrivate && !wantPublic) {
        filter.filename = { $not: { $regex: /^public\// } };
      }
    }

    const [res] = await db
      .collection<AssetEntity>(ASSETS_COLLECTION_NAME)
      .aggregate([
        {
          $match: {
            organizationId: this.organizationId,
          },
        },
        ...this.aggregateJoin,
        {
          $match: filter,
        },
        {
          $sort: sort,
        },
        {
          $facet: {
            paginatedResults:
              query.limit === 0
                ? undefined
                : [
                    ...(typeof query.offset !== "undefined"
                      ? [{ $skip: query.offset }]
                      : []),
                    ...(typeof query.limit !== "undefined"
                      ? [{ $limit: query.limit }]
                      : []),
                  ],
            totalCount: [
              {
                $count: "count",
              },
            ],
          },
        },
      ])
      .toArray();

    const result = {
      total: res.totalCount?.[0]?.count || 0,
      items: res.paginatedResults || [],
    };

    logger.debug(
      {
        query,
        total: result.total,
        count: result.items.length,
      },
      "Successfully retrieved assets",
    );

    return result;
  }

  public async createAsset(
    asset: Omit<
      AssetEntity,
      "_id" | "uploadedAt" | "size" | "hash" | "organizationId"
    >,
    file: File,
    source: EventSource,
  ): Promise<AssetEntity> {
    const args = {
      fileName: asset.filename,
      mimeType: asset.mimeType,
      size: file.size,
      hash: undefined as string | undefined,
    };

    const logger = this.loggerFactory("createAsset");
    logger.debug({ args }, "Creating new asset");

    const db = await getDbConnection();
    const dbClient = await getDbClient();

    const session = dbClient.startSession();
    try {
      const created = await session.withTransaction(async () => {
        const assets = db.collection<AssetEntity>(ASSETS_COLLECTION_NAME);
        const filename = asset.filename.replace(/ /g, "_");

        const existing = await assets.findOne({
          filename,
          organizationId: this.organizationId,
        });

        if (!!existing) {
          logger.error(args, "Asset with such file name already exists");
          throw new Error(`File '${filename}' already exists`);
        }

        const hash = await getFileHash(file);
        args.hash = hash;
        const existingWithSameHash = await assets.findOne({
          hash,
          appointmentId: asset.appointmentId,
          customerId: asset.customerId,
          organizationId: this.organizationId,
        });

        if (!!existingWithSameHash) {
          logger.info(args, "Asset with such hash already exists");
          return existingWithSameHash;
        }

        await this.assertFreeTierAssetsTotalLimit(file.size, session);

        logger.debug(args, "Uploading new asset");

        const publicRead = isPublicAssetPath(filename);

        await this.storage.saveFile(
          filename,
          Readable.fromWeb(file.stream() as any),
          file.size,
          {
            contentType: asset.mimeType,
            publicRead,
            cacheControl: publicRead
              ? "public, max-age=31536000, immutable"
              : undefined,
          },
        );

        logger.debug(args, "Saving new asset");

        const wantsVariants =
          publicRead && shouldGenerateImageVariants(asset.mimeType, filename);

        const dbAsset: AssetEntity = {
          ...asset,
          filename,
          organizationId: this.organizationId,
          _id: new ObjectId().toString(),
          uploadedAt: DateTime.utc().toJSDate(),
          size: file.size,
          hash,
          ...(wantsVariants
            ? { variants: { status: "pending" as const } }
            : {}),
        };

        await assets.insertOne(dbAsset);

        await this.eventService.emit(
          ASSET_CREATED_EVENT_TYPE,
          { asset: dbAsset } satisfies AssetCreatedPayload,
          source,
        );

        logger.debug(args, "Asset successfully created");

        return dbAsset;
      });

      if (
        created &&
        isPublicAssetPath(created.filename) &&
        created.variants?.status === "pending" &&
        shouldGenerateImageVariants(created.mimeType, created.filename)
      ) {
        await this.scheduleImageVariantsJob(created._id);
      }

      return created;
    } finally {
      await session.endSession();
    }
  }

  private async scheduleImageVariantsJob(assetId: string) {
    const logger = this.loggerFactory("scheduleImageVariantsJob");
    try {
      await this.jobService.scheduleJob({
        type: "core",
        requestType: "asset-image-variants",
        executeAt: "now",
        payload: { assetId },
        deduplication: { id: `asset-image-variants:${assetId}` },
      });
    } catch (error) {
      logger.error(
        {
          assetId,
          error: error instanceof Error ? error.message : String(error),
        },
        "Failed to schedule asset-image-variants job",
      );
    }
  }

  public async findAssetByFilename(
    filename: string,
  ): Promise<AssetEntity | null> {
    const db = await getDbConnection();
    const assets = db.collection<AssetEntity>(ASSETS_COLLECTION_NAME);

    const direct = await assets.findOne({
      organizationId: this.organizationId,
      filename,
    });

    if (direct) {
      return direct;
    }

    const byLegacy = await assets.findOne({
      organizationId: this.organizationId,
      legacyFilenames: filename,
    });

    if (byLegacy) {
      return byLegacy;
    }

    if (
      !isPublicAssetPath(filename) &&
      isLibraryPublicCandidate({ filename })
    ) {
      const asPublic = await assets.findOne({
        organizationId: this.organizationId,
        filename: `public/${filename.replace(/^\//, "")}`,
      });

      if (asPublic) {
        return asPublic;
      }
    }

    // Variant keys are not Mongo rows — resolve the parent original.
    const variant = parsePublicImageVariantPath(filename);
    if (variant) {
      const byWidths = await assets.findOne({
        organizationId: this.organizationId,
        [`variants.widths.${variant.size}`]: filename,
      });

      if (byWidths) {
        return byWidths;
      }

      // stemPath is the full original (`public/photo.png` from `…@md.webp`).
      const byOriginal = await assets.findOne({
        organizationId: this.organizationId,
        filename: variant.stemPath,
      });

      if (byOriginal) {
        return byOriginal;
      }
    }

    return null;
  }

  public async updateAsset(
    assetId: string,
    update: AssetUpdate,
    source: EventSource,
  ): Promise<void> {
    const logger = this.loggerFactory("updateAsset");
    logger.debug({ assetId }, "Updating asset");

    const db = await getDbConnection();
    const assets = db.collection<AssetEntity>(ASSETS_COLLECTION_NAME);

    const { _id, filename, uploadedAt, mimeType, isPrivate, ...rest } =
      update as AssetUpdate & Partial<Asset>;

    const updateObj: Record<string, unknown> = { ...rest };

    if (typeof isPrivate === "boolean") {
      await this.setLibraryVisibility(assetId, isPrivate);
    }

    if (Object.keys(updateObj).length) {
      await assets.updateOne(
        {
          _id: assetId,
          organizationId: this.organizationId,
        },
        {
          $set: updateObj,
        },
      );
    }

    const asset = await this.getAsset(assetId);
    if (asset) {
      await this.eventService.emit(
        ASSET_UPDATED_EVENT_TYPE,
        { asset, update: updateObj } satisfies AssetUpdatedPayload,
        source,
      );
    }

    logger.debug({ assetId }, "Asset was successfully updated");
  }

  /**
   * Move a library asset into/out of `public/` (copy + Mongo update).
   * Appointment/customer scoped paths are never rewritten.
   */
  public async setLibraryVisibility(
    assetId: string,
    isPrivate: boolean,
  ): Promise<void> {
    const logger = this.loggerFactory("setLibraryVisibility");
    const db = await getDbConnection();
    const assets = db.collection<AssetEntity>(ASSETS_COLLECTION_NAME);
    const asset = await assets.findOne({
      _id: assetId,
      organizationId: this.organizationId,
    });

    if (!asset) {
      throw new Error("Asset not found");
    }

    if (
      !isLibraryPublicCandidate(asset) ||
      isScopedPrivateAssetPath(asset.filename)
    ) {
      logger.warn(
        { assetId, filename: asset.filename },
        "Skipping visibility change for scoped private asset",
      );

      return;
    }

    const currentlyPublic = isPublicAssetPath(asset.filename);
    const wantPublic = !isPrivate;

    if (currentlyPublic === wantPublic) {
      return;
    }

    if (!this.storage.copyFile) {
      throw new Error("Storage does not support copyFile");
    }

    const newFilename = wantPublic
      ? toPublicAssetPath(asset.filename)
      : toPrivateLibraryAssetPath(asset.filename);

    await this.storage.copyFile(asset.filename, newFilename, {
      contentType: asset.mimeType,
      publicRead: wantPublic,
      cacheControl: wantPublic
        ? "public, max-age=31536000, immutable"
        : undefined,
    });

    const setFields: Record<string, unknown> = { filename: newFilename };

    const wantsVariants =
      wantPublic && shouldGenerateImageVariants(asset.mimeType, newFilename);

    if (wantsVariants) {
      setFields.variants = { status: "pending" as const };
    }

    const mongoUpdate: Record<string, unknown> = {
      $set: setFields,
      $addToSet: { legacyFilenames: asset.filename },
    };

    if (!wantPublic) {
      mongoUpdate.$unset = { variants: "" };
    }

    await assets.updateOne(
      { _id: assetId, organizationId: this.organizationId },
      mongoUpdate,
    );

    if (wantsVariants) {
      await this.scheduleImageVariantsJob(assetId);
    }

    logger.info(
      { assetId, from: asset.filename, to: newFilename, isPrivate },
      "Library asset visibility updated",
    );
  }

  public async deleteAsset(
    assetId: string,
    source: EventSource,
  ): Promise<Asset | null> {
    const logger = this.loggerFactory("deleteAsset");
    logger.debug({ assetId }, "Deleting asset");

    const db = await getDbConnection();
    const dbClient = await getDbClient();

    const session = dbClient.startSession();
    try {
      return await session.withTransaction(async () => {
        const assets = db.collection<Asset>(ASSETS_COLLECTION_NAME);

        const asset = await assets.findOneAndDelete({
          _id: assetId,
          organizationId: this.organizationId,
        });

        if (!asset) {
          logger.warn({ assetId }, "Asset not found");
          return null;
        }

        logger.debug(
          { assetId, fileName: asset.filename },
          "Asset deleted. Deleting file",
        );

        await this.storage.deleteFile(asset.filename);
        logger.debug({ assetId, fileName: asset.filename }, "File deleted");

        await this.eventService.emit(
          ASSET_DELETED_EVENT_TYPE,
          { assetIds: [assetId] } satisfies AssetDeletedPayload,
          source,
        );

        return asset;
      });
    } finally {
      await session.endSession();
    }
  }

  public async deleteAssets(
    assetsIds: string[],
    source: EventSource,
  ): Promise<Asset[]> {
    const logger = this.loggerFactory("deleteAssets");
    logger.debug({ assetsIds }, "Deleting assets");

    const db = await getDbConnection();
    const dbClient = await getDbClient();

    const session = dbClient.startSession();
    try {
      return await session.withTransaction(async () => {
        const assets = db.collection<AssetEntity>(ASSETS_COLLECTION_NAME);

        const toRemove = await assets
          .find({
            _id: {
              $in: assetsIds,
            },
            organizationId: this.organizationId,
          })
          .toArray();

        const { deletedCount } = await assets.deleteMany({
          _id: {
            $in: assetsIds,
          },
          organizationId: this.organizationId,
        });

        logger.debug(
          { assetsIds, deletedCount },
          "Assets deleted. Deleting files",
        );

        await this.storage.deleteFiles(toRemove.map((asset) => asset.filename));

        logger.debug({ assetsIds, deletedCount }, "Files deleted");

        if (toRemove.length) {
          await this.eventService.emit(
            ASSET_DELETED_EVENT_TYPE,
            {
              assetIds: toRemove.map((a) => a._id),
            } satisfies AssetDeletedPayload,
            source,
          );
        }

        return toRemove;
      });
    } finally {
      await session.endSession();
    }
  }

  public async checkUniqueFileName(
    filename: string,
    _id?: string,
  ): Promise<boolean> {
    const logger = this.loggerFactory("checkUniqueFileName");
    logger.debug({ filename, _id }, "Checking if file name is unqiue");

    const db = await getDbConnection();
    const assets = db.collection<AssetEntity>(ASSETS_COLLECTION_NAME);

    const filter: Filter<AssetEntity> = {
      filename,
      organizationId: this.organizationId,
    };

    if (_id) {
      filter._id = {
        $ne: _id,
      };
    }

    const hasNext = await assets
      .aggregate([
        {
          $match: filter,
        },
      ])
      .hasNext();

    logger.debug(
      { filename, _id },
      `File name is${hasNext ? " not" : ""} unqiue`,
    );

    return !hasNext;
  }

  public async streamAsset(
    filename: string,
  ): Promise<{ stream: Readable; asset: AssetEntity } | null> {
    const logger = this.loggerFactory("streamAsset");
    logger.info({ filename }, "Streaming asset");

    const variant = parsePublicImageVariantPath(filename);
    const asset = await this.findAssetByFilename(filename);

    // Variant WebP siblings live only in S3. Prefer the requested key.
    const storageKey = variant ? filename : asset?.filename || filename;

    logger.debug(
      {
        filename,
        storageKey,
        assetId: asset?._id,
        isVariant: !!variant,
      },
      "Resolving storage key for stream",
    );

    let result = await this.storage.getFile(storageKey);

    if (!result && !variant && filename !== storageKey) {
      result = await this.storage.getFile(filename);
    }

    if (!result) {
      logger.warn({ filename, storageKey }, "File not found in storage");
      return null;
    }

    // Public variants may stream even if the parent Mongo row is missing
    // (e.g. local before metadata catch-up), as long as the S3 object exists.
    if (!asset) {
      if (!variant) {
        logger.warn({ filename }, "Asset not found");
        return null;
      }

      return {
        stream: result.stream,
        asset: {
          _id: "",
          organizationId: this.organizationId,
          filename,
          mimeType: "image/webp",
          size: result.contentLength,
          uploadedAt: new Date(0),
          hash: "",
        },
      };
    }

    if (variant) {
      return {
        stream: result.stream,
        asset: {
          ...asset,
          filename,
          mimeType: "image/webp",
          size: result.contentLength,
        },
      };
    }

    return { stream: result.stream, asset };
  }

  private get aggregateJoin() {
    return [
      {
        $lookup: {
          from: APPOINTMENTS_COLLECTION_NAME,
          localField: "appointmentId",
          foreignField: "_id",
          as: "appointment",
          pipeline: [
            {
              $match: {
                organizationId: this.organizationId,
              },
            },
          ],
        },
      },
      {
        $lookup: {
          from: CUSTOMERS_COLLECTION_NAME,
          localField: "customerId",
          foreignField: "_id",
          as: "customer",
          pipeline: [
            {
              $match: {
                organizationId: this.organizationId,
              },
            },
          ],
        },
      },
      {
        $set: {
          appointment: {
            $first: "$appointment",
          },
          customer: {
            $first: "$customer",
          },
        },
      },
      {
        $lookup: {
          from: "customers",
          localField: "appointment.customerId",
          foreignField: "_id",
          as: "appointmentCustomer",
          pipeline: [
            {
              $match: {
                organizationId: this.organizationId,
              },
            },
          ],
        },
      },
      {
        $set: {
          customer: {
            $ifNull: ["$customer", { $first: "$appointmentCustomer" }],
          },
        },
      },
      {
        $unset: "appointmentCustomer",
      },
    ];
  }
}
