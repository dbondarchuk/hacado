import type { RatingStarsProps } from "./schema";

export const RatingStarsPropsDefaults = {
  props: {
    rating: 5,
    totalStars: 5,
    showUnfilledStars: true,
  },
  style: {
    display: [
      {
        value: "inline-block",
      },
    ],
    width: [
      {
        value: { value: 1, unit: "rem" },
      },
    ],
    height: [
      {
        value: { value: 1, unit: "rem" },
      },
    ],
    fill: [
      {
        value: "currentColor",
      },
    ],
  },
} as const satisfies RatingStarsProps;
