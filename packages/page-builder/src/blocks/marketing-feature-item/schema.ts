import { generateId } from "@hacado/builder/helpers";
import { BaseReaderBlockProps } from "@hacado/builder/reader";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import {
  embeddedSlotSchema,
  migratePropsSlots,
  migrateSlotValue,
} from "@hacado/page-builder-base/slots/schema";
import { ALL_STYLES_SCHEMA as zStyles } from "@hacado/page-builder-base/style/definitions";
import * as z from "zod";
import { GridContainerPropsDefaults } from "../grid-container/defaults";
import { HeadingPropsDefaults } from "../heading/defaults";
import { IconPropsDefaults } from "../icon/defaults";
import { InlineContainerPropsDefaults } from "../inline-container/defaults";
import { TextPropsDefaults } from "../text/defaults";

const SLOT_KEYS = [
  "cardIcon",
  "title",
  "description",
  "detailHeadline",
  "detailBullets",
] as const;

const zSlot = embeddedSlotSchema(zStyles);

export const MarketingFeatureItemPropsSchema = z.object({
  style: zStyles.describe(
    "Optional responsive styles. Keys must be from this block's supportedStyles; use getStyleSchema for value shapes.",
  ),
  props: z.preprocess(
    (val) =>
      val && typeof val === "object"
        ? migratePropsSlots(val as Record<string, unknown>, [...SLOT_KEYS])
        : val,
    z
      .object({
        cardIcon: zSlot.describe("Icon area on the feature card"),
        title: zSlot.describe("Feature title on the card"),
        description: zSlot.describe("Short description on the card"),
        detailHeadline: zSlot.describe("Headline in the expanded detail panel"),
        detailBullets: zSlot.describe(
          "Bullet list in the expanded detail panel",
        ),
      })
      .describe("Block configuration props"),
  ),
});

export type MarketingFeatureItemProps = z.infer<
  typeof MarketingFeatureItemPropsSchema
>;

export type MarketingFeatureItemReaderProps = BaseReaderBlockProps<any> &
  MarketingFeatureItemProps;

function heading(text: string, level: "h2" | "h3" = "h3") {
  const h = HeadingPropsDefaults();
  return {
    ...h,
    props: {
      ...h.props,
      level,
      children: [
        {
          type: "InlineContainer",
          id: generateId(),
          data: {
            style: InlineContainerPropsDefaults.style,
            props: {
              children: [
                {
                  type: "InlineText",
                  id: generateId(),
                  data: {
                    props: { text },
                    style: {},
                  },
                },
              ],
            },
          },
        },
      ],
    },
  };
}

const bulletRow = (t: I18nFn<undefined, undefined>, labelKey: BaseAllKeys) => ({
  type: "InlineContainer" as const,
  id: generateId(),
  data: {
    style: {
      ...InlineContainerPropsDefaults.style,
      display: [{ value: "flex" }],
      flexDirection: [{ value: "row" }],
      alignItems: [{ value: "center" }],
      gap: [{ value: { value: 0.5, unit: "rem" } }],
    },
    props: {
      children: [
        {
          type: "Icon",
          id: generateId(),
          data: {
            ...IconPropsDefaults,
            props: {
              icon: "check",
            },
            style: {
              ...IconPropsDefaults.style,
              width: [{ value: { value: 1, unit: "rem" } }],
              height: [{ value: { value: 1, unit: "rem" } }],
              flexShrink: [{ value: "0" }],
            },
          },
        },
        {
          type: "InlineText",
          id: generateId(),
          data: {
            props: { text: t(labelKey) },
            style: {},
          },
        },
      ],
    },
  },
});

export const MarketingFeatureItemPropsDefaults = (
  t: I18nFn<undefined, undefined>,
): MarketingFeatureItemProps => ({
  style: {},
  props: {
    cardIcon: migrateSlotValue({
      children: [
        {
          type: "Icon",
          id: generateId(),
          data: {
            ...IconPropsDefaults,
            props: { icon: "globe" },
            style: {
              ...IconPropsDefaults.style,
              width: [{ value: { value: 1.75, unit: "rem" } }],
              height: [{ value: { value: 1.75, unit: "rem" } }],
            },
          },
        },
      ],
    }),
    title: migrateSlotValue({
      children: [
        {
          type: "Heading",
          id: generateId(),
          data: heading(
            t("builder.pageBuilder.marketingDefaults.featureItem.title"),
            "h3",
          ),
        },
      ],
    }),
    description: migrateSlotValue({
      children: [
        {
          type: "Text",
          id: generateId(),
          data: {
            ...TextPropsDefaults,
            style: {
              ...TextPropsDefaults.style,
            },
            props: {
              value: [
                {
                  type: "paragraph",
                  content: [
                    {
                      text: t(
                        "builder.pageBuilder.marketingDefaults.featureItem.description",
                      ),
                    },
                  ],
                },
              ],
            },
          },
        },
      ],
    }),
    detailHeadline: migrateSlotValue({
      children: [
        {
          type: "Heading",
          id: generateId(),
          data: heading(
            t(
              "builder.pageBuilder.marketingDefaults.featureItem.detailHeadline",
            ),
            "h3",
          ),
        },
      ],
    }),
    detailBullets: migrateSlotValue({
      children: [
        {
          type: "GridContainer",
          id: generateId(),
          data: {
            ...GridContainerPropsDefaults,
            style: {
              ...GridContainerPropsDefaults.style,
              gridTemplateColumns: [
                { value: "1fr", breakpoint: [] },
                {
                  value: "repeat(2, minmax(0, 1fr))",
                  breakpoint: ["sm"],
                },
              ],
              gap: [
                {
                  value: { value: 0.5, unit: "rem" },
                },
              ],
            },
            props: {
              children: [
                bulletRow(
                  t,
                  "builder.pageBuilder.marketingDefaults.featureItem.bullet1",
                ),
                bulletRow(
                  t,
                  "builder.pageBuilder.marketingDefaults.featureItem.bullet2",
                ),
              ],
            },
          },
        },
      ],
    }),
  },
});
