import { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import {
  GOOGLE_REVIEW_ITEM_NAME,
  GOOGLE_REVIEWS_ARG,
} from "../../service/reviews-query";
import {
  GoogleReviewsContainerProps,
  GoogleReviewsContainerPropsDefaults,
} from "./schema";

export const googleReviewsGridStyle = {
  display: [{ value: "grid" }],
  gridTemplateColumns: [
    { value: "1fr" },
    { value: "repeat(2, 1fr)", breakpoint: ["md" as const] },
  ],
  gap: [{ value: { value: 1, unit: "rem" } }],
  width: [{ value: { value: 100, unit: "%" } }],
  alignItems: [{ value: "stretch" }],
};

const rem = (value: number) => ({ value, unit: "rem" as const });

const compactTextPadding = {
  padding: [
    {
      value: {
        top: rem(0),
        bottom: rem(0),
        left: rem(0),
        right: rem(0),
      },
    },
  ],
};

const reviewTextBlock = (
  text: string,
  style: Record<string, unknown> = {},
): TEditorBlock => ({
  id: generateId(),
  type: "Text",
  data: {
    props: {
      value: [{ type: "paragraph", content: [{ text }] }],
    },
    style: {
      ...compactTextPadding,
      fontSize: [{ value: rem(1) }],
      ...style,
    },
  },
});

const inlineContainerStyle = {
  ...compactTextPadding,
  display: [{ value: "inline-flex" }],
  flexDirection: [{ value: "row" }],
  alignItems: [{ value: "center" }],
  gap: [{ value: rem(0.5) }],
};

const reviewRatingStars = (rating: string): TEditorBlock => ({
  id: generateId(),
  type: "RatingStars",
  data: {
    props: {
      rating,
      totalStars: 5,
      showUnfilledStars: true,
    },
    style: {
      display: [{ value: "inline-block" }],
      width: [{ value: rem(0.825) }],
      height: [{ value: rem(0.825) }],
      fill: [{ value: "currentColor" }],
    },
  },
});

const reviewHeading = (author: string, rating: string): TEditorBlock => ({
  id: generateId(),
  type: "Heading",
  data: {
    props: {
      level: "h4" as const,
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
                    props: { text: author },
                  },
                },
                reviewRatingStars(rating),
              ],
            },
          },
        },
      ],
    },
    style: {
      ...compactTextPadding,
      fontWeight: [{ value: "600" }],
      textAlign: [{ value: "left" }],
    },
  },
});

export const buildGoogleReviewsAttribution = (): TEditorBlock => ({
  id: generateId(),
  type: "Container",
  data: {
    style: {
      display: [{ value: "flex" }],
      flexDirection: [{ value: "row" }],
      alignItems: [{ value: "center" }],
      justifyContent: [{ value: "center" }],
      gap: [{ value: rem(0.5) }],
      width: [{ value: { value: 100, unit: "%" } }],
      gridColumnStart: [{ value: 1 }],
      gridColumnEnd: [{ value: -1 }],
      padding: [
        {
          value: {
            top: rem(0.5),
            bottom: rem(0),
            left: rem(0),
            right: rem(0),
          },
        },
      ],
    },
    props: {
      children: [
        {
          id: generateId(),
          type: "Media",
          data: {
            props: {
              type: "photo",
              src: "/logos/google.svg",
              alt: "Google",
              linkHref: null,
              poster: null,
              controls: false,
              autoplay: false,
              loop: false,
              muted: true,
              preload: "metadata",
            },
            style: {
              display: [{ value: "block" }],
              width: [{ value: rem(1.125) }],
              height: [{ value: rem(1.125) }],
              objectFit: [{ value: "contain" }],
            },
          },
        },
        {
          id: generateId(),
          type: "Link",
          data: {
            props: {
              url: "{{ mapsUri }}",
              target: "_blank",
              children: [
                {
                  type: "InlineText",
                  id: generateId(),
                  data: {
                    props: { text: "Google reviews" },
                  },
                },
              ],
            },
            style: {
              color: [{ value: "var(--value-muted-foreground-color)" }],
              fontSize: [{ value: rem(0.875) }],
              textAlign: [{ value: "center" }],
              textDecoration: [{ value: "underline" }],
            },
          },
        },
      ],
    },
  },
});

export const buildGoogleReviewCell = (
  arrayName = GOOGLE_REVIEWS_ARG,
  itemName = GOOGLE_REVIEW_ITEM_NAME,
): TEditorBlock => ({
  id: generateId(),
  type: "Container",
  repeatable: { value: arrayName, itemName },
  data: {
    style: {
      display: [{ value: "flex" }],
      flexDirection: [{ value: "column" }],
      gap: [{ value: rem(0.5) }],
      width: [{ value: { value: 100, unit: "%" } }],
      padding: [
        {
          value: {
            top: rem(1),
            bottom: rem(1),
            left: rem(1),
            right: rem(1),
          },
        },
      ],
    },
    props: {
      children: [
        reviewHeading(`{{ ${itemName}.author }}`, `{{ ${itemName}.rating }}`),
        reviewTextBlock(`{{ ${itemName}.comment }}`),
      ],
    },
  },
});

export const GoogleReviewsContainerDefaultValue =
  (): GoogleReviewsContainerProps => ({
    ...GoogleReviewsContainerPropsDefaults,
    style: googleReviewsGridStyle,
    props: {
      ...GoogleReviewsContainerPropsDefaults.props,
      children: [buildGoogleReviewCell(), buildGoogleReviewsAttribution()],
    },
  });
