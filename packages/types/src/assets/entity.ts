import { WithDatabaseId, WithOrganizationId } from "../database";
import { Prettify } from "../utils";

export type AssetVariants = {
  status: "pending" | "ready" | "failed";
  /** Keys are size names (`sm`/`md`/`lg`/`xl`/`2xl`) → S3 variant filename. */
  widths?: Record<string, string>;
  sourceWidth?: number;
  /** True when source was multi-frame; variants are animated WebP. */
  animated?: boolean;
  error?: string;
};

export type AssetEntity = Prettify<
  WithOrganizationId<
    WithDatabaseId<{
      filename: string;
      size: number;
      mimeType: string;
      uploadedAt: Date;
      description?: string;
      appointmentId?: string;
      customerId?: string;
      hash: string;
      /** Previous filenames after a public/ migration move (dual-read). */
      legacyFilenames?: string[];
      variants?: AssetVariants;
    }>
  >
>;
