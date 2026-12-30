import { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import { TemplatesConfiguration } from "@hacado/builder/types";
import { AllKeys } from "@hacado/i18n";
import type { BuilderKeys } from "@hacado/i18n/keys";
import { Star } from "lucide-react";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
} from "../translations/types";
import {
  buildGoogleReviewCell,
  buildGoogleReviewsAttribution,
  googleReviewsGridStyle,
} from "./reviews-container/defaults";
import { GoogleReviewsContainerPropsDefaults } from "./reviews-container/schema";

const SectionContainerPropsDefaults = {
  style: {
    display: [{ value: "flex" }],
    flexDirection: [{ value: "column" }],
    gap: [{ value: { value: 1.5, unit: "rem" } }],
    width: [{ value: { value: 100, unit: "%" } }],
    padding: [
      {
        value: {
          top: { value: 3, unit: "rem" },
          bottom: { value: 3, unit: "rem" },
          left: { value: 1.5, unit: "rem" },
          right: { value: 1.5, unit: "rem" },
        },
      },
    ],
  },
  props: {
    children: [],
  },
};

const inlineContainerStyle = {
  padding: [
    {
      value: {
        top: { value: 0, unit: "rem" },
        bottom: { value: 0, unit: "rem" },
        left: { value: 0, unit: "rem" },
        right: { value: 0, unit: "rem" },
      },
    },
  ],
  display: [{ value: "inline-flex" }],
  flexDirection: [{ value: "row" }],
  alignItems: [{ value: "center" }],
  justifyContent: [{ value: "center" }],
  gap: [{ value: { value: 0.5, unit: "rem" } }],
};

const createHeading = (text: string): TEditorBlock => ({
  id: generateId(),
  type: "Heading",
  data: {
    props: {
      level: "h2" as const,
      children: [
        {
          type: "InlineContainer",
          id: generateId(),
          data: {
            style: inlineContainerStyle,
            props: {
              children: [
                {
                  type: "InlineText",
                  id: generateId(),
                  data: {
                    props: { text },
                  },
                },
              ],
            },
          },
        },
      ],
    },
    style: {
      textAlign: [{ value: "center" }],
      fontWeight: [{ value: "bold" }],
    },
  },
});

const buildGoogleReviewsBlock = (
  appName: string,
  appId: string,
): TEditorBlock => ({
  id: generateId(),
  type: "Container",
  data: {
    ...SectionContainerPropsDefaults,
    props: {
      children: [
        createHeading("Google reviews"),
        {
          id: generateId(),
          type: "GoogleReviewsContainer",
          metadata: { gbpAppId: appId, appName },
          data: {
            ...GoogleReviewsContainerPropsDefaults,
            style: googleReviewsGridStyle,
            props: {
              ...GoogleReviewsContainerPropsDefaults.props,
              children: [
                buildGoogleReviewCell(),
                buildGoogleReviewsAttribution(),
              ],
            },
          },
        },
      ],
    },
  },
});

export const GoogleBusinessProfileTemplates: (
  appName: string,
  appId: string,
) => TemplatesConfiguration = (appName, appId) => ({
  GoogleReviews: {
    displayName:
      "app_google-business-profile_admin.block.reviewsContainer.displayName" satisfies AllKeys<
        GoogleBusinessProfileAdminNamespace,
        GoogleBusinessProfileAdminKeys
      >,
    icon: <Star />,
    category: "builder.pageBuilder.blocks.categories.content" satisfies AllKeys<
      "builder",
      BuilderKeys
    >,
    allowedBuilderTypes: ["page"],
    getBlock: (): TEditorBlock => buildGoogleReviewsBlock(appName, appId),
  },
});
