import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { Gem, Gift } from "lucide-react";
import {
  GiftCardStudioBlocksDefaultMetadata,
  GiftCardStudioEditorsDefinition,
} from "./schema.definition";

import {
  GiftCardStudioBlocksAllowedInFooter,
  GiftCardStudioBlocksSchema,
} from "./block-schemas";
import {
  GiftCardPurchaseBlockConfiguration,
  GiftCardPurchaseBlockEditor,
} from "./gift-card-purchase";
import {
  GiftCardPurchaseShowcaseBlockConfiguration,
  GiftCardPurchaseShowcaseBlockEditor,
} from "./gift-card-purchase-showcase";

export { GiftCardStudioBlocksAllowedInFooter, GiftCardStudioBlocksSchema };

export const GiftCardStudioEditors: EditorDocumentBlocksDictionary<
  typeof GiftCardStudioBlocksSchema
> = {
  GiftCardPurchase: {
    ...GiftCardStudioEditorsDefinition.GiftCardPurchase,
    icon: <Gift />,
    Configuration: GiftCardPurchaseBlockConfiguration,
    Editor: GiftCardPurchaseBlockEditor as any,
  },
  GiftCardPurchaseShowcase: {
    ...GiftCardStudioEditorsDefinition.GiftCardPurchaseShowcase,
    icon: <Gem />,
    Configuration: GiftCardPurchaseShowcaseBlockConfiguration,
    Editor: GiftCardPurchaseShowcaseBlockEditor as any,
  },
};

type GiftCardStudioBlocksType = {
  [K in keyof typeof GiftCardStudioBlocksSchema]: {
    schema: (typeof GiftCardStudioBlocksSchema)[K];
    editor: (typeof GiftCardStudioEditors)[K];
    allowedInFooter: (typeof GiftCardStudioBlocksAllowedInFooter)[K];
    defaultMetadata: (
      appName: string,
      appId: string,
    ) => Record<string, unknown>;
  };
};

export const GiftCardStudioBlocks = Object.fromEntries(
  Object.entries(GiftCardStudioBlocksSchema).map(([key, schema]) => [
    key,
    {
      schema,
      editor:
        GiftCardStudioEditors[key as keyof typeof GiftCardStudioBlocksSchema],
      allowedInFooter:
        GiftCardStudioBlocksAllowedInFooter[
          key as keyof typeof GiftCardStudioBlocksSchema
        ],
      defaultMetadata: GiftCardStudioBlocksDefaultMetadata,
    },
  ]),
) as GiftCardStudioBlocksType;
