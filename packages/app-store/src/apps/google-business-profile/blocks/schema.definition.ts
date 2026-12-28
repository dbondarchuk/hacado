import type { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { AllKeys } from "@hacado/i18n";
import type { BuilderKeys } from "@hacado/i18n/keys";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
} from "../translations/types";
import { GoogleReviewsContainerDefaultValue } from "./reviews-container/defaults";

export const GoogleBusinessProfileEditorsDefinition = {
  GoogleReviewsContainer: {
    displayName:
      "app_google-business-profile_admin.block.reviewsContainer.displayName" satisfies AllKeys<
        GoogleBusinessProfileAdminNamespace,
        GoogleBusinessProfileAdminKeys
      >,
    defaultValue: GoogleReviewsContainerDefaultValue,
    category: "builder.pageBuilder.blocks.categories.content" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    capabilities: ["content", "block"],
    tags: ["google", "reviews", "testimonials"],
    allowedBuilderTypes: ["page"],
    aiDescription: [
      "Live Google reviews provider: fetches reviews from the connected Google Business Profile and puts the items array on args under props.itemName (default review).",
      "Keep Repeatable children bound to {{ review.author }}, {{ review.rating }}, {{ review.comment }}, {{ review.reply }}, {{ review.createTime }}.",
      "Do not filter to 5-star reviews only. Settings: props.take (1-20), sort (newest | highest).",
      "The container always shows Google attribution. Reviews require a verified listing.",
    ].join(" "),
  },
} satisfies Record<string, Partial<EditorDocumentBlocksDictionary[string]>>;

export const GoogleBusinessProfileBlocksDefaultMetadata = (
  _appName: string,
  appId: string,
): Record<string, any> => ({
  gbpAppId: appId,
});
