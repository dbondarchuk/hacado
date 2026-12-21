export type { GiftCardAiRunResult } from "../ai/run";
export * from "./app";
export * from "./design";
export * from "./purchased-gift-card";
export * from "./settings";

import type { WithTotal } from "@hacado/types/database";
import type { DesignListModel, DesignModel } from "./design";
import type { PurchasedGiftCardListModel } from "./purchased-gift-card";
import type { GiftCardStudioSettings } from "./settings";

export type DesignListResponse = WithTotal<DesignListModel>;
export type DesignResponse = DesignModel | null;
export type PurchasedGiftCardListResponse =
  WithTotal<PurchasedGiftCardListModel>;

export type PurchasedGiftCardResponse = PurchasedGiftCardListModel | null;
export type GiftCardStudioSettingsResponse = Partial<GiftCardStudioSettings>;
export type GiftCardStudioPreviewResponse = {
  success: true;
  imageDataUrl: string;
};

export type GiftCardStudioSuccessResponse = { success: true };
