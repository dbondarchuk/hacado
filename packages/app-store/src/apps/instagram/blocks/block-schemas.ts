import { InstagramMediaContainerPropsSchema } from "./media-container/schema";

export const InstagramBlocksSchema = {
  InstagramMediaContainer: InstagramMediaContainerPropsSchema,
};

export const InstagramBlocksAllowedInFooter: Record<
  keyof typeof InstagramBlocksSchema,
  boolean
> = {
  InstagramMediaContainer: false,
};
