import { Readable } from "stream";
import { Asset, AssetEntity, AssetUpdate } from "../assets";
import { Query, WithTotal } from "../database";
import type { EventSource } from "../events/envelope";

export type SizedPublicImageResult =
  | { kind: "redirect"; location: string }
  | {
      kind: "body";
      body: Buffer;
      contentType: string;
      contentLength: number;
    }
  | {
      kind: "stream";
      stream: Readable;
      contentType: string;
      contentLength: number;
    };

export interface IAssetsService {
  getAsset(_id: string): Promise<Asset | null>;
  getAssets(
    query: Query & {
      accept?: string[];
      customerId?: string | string[];
      appointmentId?: string | string[];
      /** false = public/ only; true = non-public. Omit both sides = no filter. */
      isPrivate?: boolean[];
    },
  ): Promise<WithTotal<Asset>>;
  createAsset(
    asset: Omit<
      AssetEntity,
      "_id" | "uploadedAt" | "size" | "hash" | "organizationId"
    >,
    file: File,
    source: EventSource,
  ): Promise<AssetEntity>;
  updateAsset(
    id: string,
    update: Partial<AssetUpdate>,
    source: EventSource,
  ): Promise<void>;
  deleteAsset(id: string, source: EventSource): Promise<AssetEntity | null>;
  deleteAssets(ids: string[], source: EventSource): Promise<AssetEntity[]>;
  checkUniqueFileName(filename: string, _id?: string): Promise<boolean>;
  streamAsset(
    filename: string,
  ): Promise<{ stream: Readable; asset: AssetEntity } | null>;
  findAssetByFilename(filename: string): Promise<AssetEntity | null>;
  /** Lazy WebP size (`sm`…`5xl`): Redis → S3 → sharp on demand. */
  resolveSizedImage(
    filename: string,
    size: string,
    mimeType?: string,
  ): Promise<SizedPublicImageResult | null>;
}
