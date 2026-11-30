import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import { IAssetsStorage, SaveFileOptions } from "@hacado/types/apps";
import { maskify } from "@hacado/utils/string";
import { Readable } from "stream";
import { S3Configuration } from "./types";
import { buildPublicObjectUrl } from "./utils";

const DEFAULT_BUCKET_NAME = "assets";

export class S3AssetsStorageService implements IAssetsStorage {
  protected readonly loggerFactory: LoggerFactory;

  public constructor(
    protected readonly organizationId: string,
    protected readonly s3Configuration: S3Configuration,
  ) {
    this.loggerFactory = getLoggerFactory(
      "S3AssetsStorageService",
      organizationId,
    );
  }

  public async getFile(
    filename: string,
  ): Promise<{ stream: Readable; contentLength: number } | null> {
    const logger = this.loggerFactory("getFile");
    logger.debug(
      {
        filename,
        bucket: this.getBucketName(),
      },
      "Getting file from S3",
    );

    const fileKey = this.getKey(filename);
    try {
      const client = this.getClient();
      const response = await client.send(
        new GetObjectCommand({
          Bucket: this.getBucketName(),
          Key: fileKey,
        }),
      );

      if (!response.Body || !response.ContentLength) {
        logger.error({ filename, fileKey }, "S3 response has no body");
        throw new Error("S3 response has no body");
      }

      logger.debug(
        { filename, fileKey, contentLength: response.ContentLength },
        "Successfully retrieved file from S3",
      );

      return {
        stream: response.Body as Readable,
        contentLength: response.ContentLength,
      };
    } catch (error: any) {
      if (error?.name === "NoSuchKey" || error?.name === "NotFound") {
        logger.error({ filename, fileKey }, "File not found in S3");
        return null;
      }

      logger.error(
        {
          filename,
          fileKey,
          error: error?.message || error?.toString(),
        },
        "Error getting file from S3",
      );

      throw new Error("Error getting file from S3");
    }
  }

  public async saveFile(
    filename: string,
    file: Readable,
    fileLength: number,
    options?: SaveFileOptions,
  ): Promise<void> {
    const logger = this.loggerFactory("saveFile");
    logger.debug(
      {
        filename,
        fileLength,
        bucket: this.getBucketName(),
        publicRead: options?.publicRead,
        contentType: options?.contentType,
      },
      "Saving file to S3",
    );

    const fileKey = this.getKey(filename);
    try {
      const client = this.getClient();

      await client.send(
        new PutObjectCommand({
          Bucket: this.getBucketName(),
          Key: fileKey,
          Body: file,
          ContentLength: fileLength,
          ...(options?.contentType ? { ContentType: options.contentType } : {}),
          ...(options?.publicRead ? { ACL: "public-read" } : {}),
          ...(options?.cacheControl
            ? { CacheControl: options.cacheControl }
            : options?.publicRead
              ? { CacheControl: "public, max-age=31536000, immutable" }
              : {}),
          ...(options?.contentDisposition
            ? { ContentDisposition: options.contentDisposition }
            : {}),
        }),
      );

      logger.info(
        { filename, fileKey, fileLength },
        "Successfully saved file to S3",
      );
    } catch (error: any) {
      logger.error(
        {
          filename,
          fileKey,
          fileLength,
          error: error?.message || error?.toString(),
        },
        "Error saving file to S3",
      );

      throw new Error("Error saving file to S3");
    }
  }

  public async copyFile(
    sourceFilename: string,
    destFilename: string,
    options?: SaveFileOptions,
  ): Promise<void> {
    const logger = this.loggerFactory("copyFile");
    const bucket = this.getBucketName();
    const sourceKey = this.getKey(sourceFilename);
    const destKey = this.getKey(destFilename);

    logger.debug(
      { sourceFilename, destFilename, sourceKey, destKey },
      "Copying file in S3",
    );

    try {
      const client = this.getClient();
      await client.send(
        new CopyObjectCommand({
          Bucket: bucket,
          CopySource: `${bucket}/${sourceKey}`,
          Key: destKey,
          MetadataDirective: "REPLACE",
          ...(options?.contentType ? { ContentType: options.contentType } : {}),
          ...(options?.publicRead ? { ACL: "public-read" } : {}),
          ...(options?.cacheControl
            ? { CacheControl: options.cacheControl }
            : options?.publicRead
              ? { CacheControl: "public, max-age=31536000, immutable" }
              : {}),
          ...(options?.contentDisposition
            ? { ContentDisposition: options.contentDisposition }
            : {}),
        }),
      );

      logger.info({ sourceFilename, destFilename }, "Successfully copied file");
    } catch (error: any) {
      logger.error(
        {
          sourceFilename,
          destFilename,
          error: error?.message || error?.toString(),
        },
        "Error copying file in S3",
      );

      throw new Error("Error copying file in S3");
    }
  }

  public getPublicFileUrl(filename: string): string | null {
    return buildPublicObjectUrl(
      this.s3Configuration,
      this.organizationId,
      filename,
    );
  }

  public async deleteFile(filename: string): Promise<void> {
    const logger = this.loggerFactory("deleteFile");
    logger.debug(
      {
        filename,
        bucket: this.getBucketName(),
      },
      "Deleting file from S3",
    );

    const fileKey = this.getKey(filename);
    try {
      const exists = await this.checkExists(filename);
      if (!exists) {
        logger.debug(
          { filename, fileKey },
          "File does not exist, skipping deletion",
        );

        return;
      }

      const client = this.getClient();
      await client.send(
        new DeleteObjectCommand({
          Bucket: this.getBucketName(),
          Key: fileKey,
        }),
      );

      logger.info({ filename, fileKey }, "Successfully deleted file from S3");
    } catch (error: any) {
      logger.error(
        {
          filename,
          fileKey,
          error: error?.message || error?.toString(),
        },
        "Error deleting file from S3",
      );

      throw new Error("Error deleting file from S3");
    }
  }

  public async deleteFiles(filenames: string[]): Promise<void> {
    const logger = this.loggerFactory("deleteFiles");
    logger.debug(
      { filenames, fileCount: filenames.length },
      "Deleting multiple files from S3",
    );

    if (!filenames.length) {
      return;
    }

    try {
      let totalDeleted = 0;
      const client = this.getClient();
      const bucket = this.getBucketName();
      for (let i = 0; i < filenames.length; i += 1000) {
        const batch = filenames.slice(i, i + 1000);
        logger.debug(
          { startIndex: i, batchCount: batch.length },
          "Deleting batch of files from S3",
        );

        try {
          await client.send(
            new DeleteObjectsCommand({
              Bucket: bucket,
              Delete: {
                Objects: batch.map((filename) => ({
                  Key: this.getKey(filename),
                })),
                Quiet: true,
              },
            }),
          );
        } catch (error: any) {
          // Some S3-compatible stores (e.g. local SeaweedFS) return a body the
          // AWS SDK cannot deserialize for DeleteObjects. Fall back per key.
          logger.warn(
            {
              startIndex: i,
              batchCount: batch.length,
              error: error?.message || error?.toString(),
            },
            "Batch DeleteObjects failed; falling back to individual deletes",
          );

          await Promise.all(
            batch.map(async (filename) => {
              const fileKey = this.getKey(filename);
              await client.send(
                new DeleteObjectCommand({
                  Bucket: bucket,
                  Key: fileKey,
                }),
              );
            }),
          );
        }

        totalDeleted += batch.length;
      }

      logger.debug(
        { fileCount: filenames.length, totalDeleted },
        "Successfully deleted all files from S3",
      );
    } catch (error: any) {
      logger.error(
        {
          filenames,
          error: error?.message || error?.toString(),
        },
        "Error deleting files from S3",
      );

      throw new Error("Error deleting files from S3");
    }
  }

  public async checkExists(filename: string): Promise<boolean> {
    const logger = this.loggerFactory("checkExists");
    logger.debug(
      {
        filename,
        bucket: this.getBucketName(),
      },
      "Checking if file exists in S3",
    );

    const fileKey = this.getKey(filename);
    try {
      const client = this.getClient();

      await client.send(
        new HeadObjectCommand({
          Bucket: this.getBucketName(),
          Key: fileKey,
        }),
      );

      logger.debug({ filename, fileKey }, "File exists in S3");

      return true;
    } catch (error: any) {
      if (error?.name === "NoSuchKey" || error?.name === "NotFound") {
        logger.debug({ filename, fileKey }, "File does not exist in S3");
        return false;
      }

      logger.error(
        {
          filename,
          fileKey,
          errorName: error?.name,
          errorCode: error?.code,
          error: error?.message || error?.toString(),
        },
        "Error checking if file exists in S3",
      );

      throw new Error("Error checking if file exists in S3");
    }
  }

  private getClient() {
    const logger = this.loggerFactory("getClient");

    logger.debug(
      {
        region: this.s3Configuration.region,
        endpoint: this.s3Configuration.endpoint,
        accessKeyId: this.s3Configuration.accessKeyId
          ? maskify(this.s3Configuration.accessKeyId)
          : undefined,
        forcePathStyle: this.s3Configuration.forcePathStyle,
      },
      "Creating S3 client",
    );

    if (
      !this.s3Configuration // ||
      // !this.s3Configuration.region ||
      // !this.s3Configuration.accessKeyId ||
      // !this.s3Configuration.secretAccessKey
    ) {
      logger.error({}, "Invalid S3 configuration");

      throw new Error("Invalid S3 configuration");
    }

    logger.debug(
      {
        region: this.s3Configuration.region,
        endpoint: this.s3Configuration.endpoint,
      },
      "S3 client created successfully",
    );

    return new S3Client({
      region: this.s3Configuration.region,
      credentials: {
        accessKeyId: this.s3Configuration.accessKeyId,
        secretAccessKey: this.s3Configuration.secretAccessKey,
      },
      endpoint: this.s3Configuration.endpoint,
      forcePathStyle: this.s3Configuration.forcePathStyle,
    });
  }

  private getBucketName() {
    const bucketName = this.s3Configuration?.bucket ?? DEFAULT_BUCKET_NAME;

    const logger = this.loggerFactory("getBucketName");
    logger.debug(
      {
        bucketName,
        defaultBucket: this.s3Configuration?.bucket ? false : true,
      },
      "Getting S3 bucket name",
    );

    return `${bucketName}`;
  }

  private getKey(filename: string) {
    return `${this.organizationId}/${filename}`;
  }
}
