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
      "Live Google reviews provider: fetches reviews from the connected Google Business Profile and puts the items array on args under props.arrayName (default reviews).",
      "Repeatable value is the array name. Each item is always review: Heading h4 with InlineText {{ review.author }} and xsmall RatingStars {{ review.rating }} in the same heading row, then Text {{ review.comment }}.",
      "Settings: props.arrayName, props.take (1-20), sort (newest | highest), fiveStarOnly, withTextOnly, generateJsonLd (default true; LocalBusiness JSON-LD with official Google aggregateRating and displayed Review nodes).",
      "Put Google attribution as a non-repeatable last child spanning the full grid row, linking to {{ mapsUri }}. Use {{ reviewLink }} for a leave-a-review button. Reviews require a verified listing.",
    ].join(" "),
  },
} satisfies Record<string, Partial<EditorDocumentBlocksDictionary[string]>>;

export const GoogleBusinessProfileBlocksDefaultMetadata = (
  _appName: string,
  appId: string,
): Record<string, any> => ({
  gbpAppId: appId,
});
