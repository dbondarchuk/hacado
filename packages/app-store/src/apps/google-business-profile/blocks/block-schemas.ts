import { GoogleReviewsContainerPropsSchema } from "./reviews-container/schema";

export const GoogleBusinessProfileBlocksSchema = {
  GoogleReviewsContainer: GoogleReviewsContainerPropsSchema,
};

export const GoogleBusinessProfileBlocksAllowedInFooter: Record<
  keyof typeof GoogleBusinessProfileBlocksSchema,
  boolean
> = {
  GoogleReviewsContainer: false,
};
