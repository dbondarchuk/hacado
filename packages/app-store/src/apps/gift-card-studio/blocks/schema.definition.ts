import type { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { GiftCardStudioAdminAllKeys } from "../translations/types";
import { GiftCardPurchaseShowcaseBlockPropsDefaults } from "./gift-card-purchase-showcase/schema";
import { GiftCardPurchaseBlockPropsDefaults } from "./gift-card-purchase/schema";

export const GiftCardStudioEditorsDefinition = {
  GiftCardPurchase: {
    displayName:
      "app_gift-card-studio_admin.block.giftCardPurchase.displayName" satisfies GiftCardStudioAdminAllKeys,
    defaultValue: GiftCardPurchaseBlockPropsDefaults,
    category:
      "app_gift-card-studio_admin.block.giftCardPurchase.category" satisfies GiftCardStudioAdminAllKeys,
    capabilities: ["block"],
    tags: ["gift-card"],
    allowedBuilderTypes: ["page"],
  },
  GiftCardPurchaseShowcase: {
    displayName:
      "app_gift-card-studio_admin.block.giftCardPurchaseShowcase.displayName" satisfies GiftCardStudioAdminAllKeys,
    defaultValue: GiftCardPurchaseShowcaseBlockPropsDefaults,
    category:
      "app_gift-card-studio_admin.block.giftCardPurchase.category" satisfies GiftCardStudioAdminAllKeys,
    capabilities: ["block"],
    tags: ["gift-card"],
    allowedBuilderTypes: ["page"],
  },
} satisfies Record<string, Partial<EditorDocumentBlocksDictionary[string]>>;

export const GiftCardStudioBlocksDefaultMetadata = (
  _appName: string,
  appId: string,
): Record<string, unknown> => ({
  giftCardStudioAppId: appId,
});
