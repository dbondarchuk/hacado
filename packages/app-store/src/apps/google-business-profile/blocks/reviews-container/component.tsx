import { getPendingScopes, PENDING_SCOPES_ARG } from "@hacado/builder/helpers";
import { BaseReaderBlockProps, ReaderChildren } from "@hacado/builder/reader";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import type { GbpReviewItem, GbpReviewSummary } from "../../models";
import {
  GOOGLE_REVIEW_ITEM_NAME,
  GOOGLE_REVIEWS_ARG,
} from "../../service/reviews-query";
import { GoogleReviewsContainerReaderProps } from "./schema";

export type GoogleReviewBlockItem = GbpReviewItem & { index?: number };

type GoogleReviewsContainerComponentProps = {
  items: GoogleReviewBlockItem[];
  children: GoogleReviewsContainerReaderProps["props"]["children"];
  style: GoogleReviewsContainerReaderProps["style"];
  arrayName: string;
  blockBase?: { className?: string; id?: string };
  restProps: {} & {
    ReaderBlock: React.ComponentType<BaseReaderBlockProps<any>>;
  };
  isEditor?: boolean;
  appId?: string;
  args?: any;
  mapsUri?: string;
  reviewLink?: string;
  summary?: GbpReviewSummary;
};

export const createPendingGoogleReviews = (
  count: number,
): GoogleReviewBlockItem[] =>
  Array.from({ length: Math.max(1, count) }, (_, index) => ({
    id: `pending-${index}`,
    author: "",
    rating: 0,
    comment: "",
  }));

export const withPendingScope = (args: any, itemName: string) => ({
  ...args,
  [PENDING_SCOPES_ARG]: [...getPendingScopes(args), itemName],
});

export const GoogleReviewsContainerSkeleton = ({
  take,
  args,
  ...rest
}: Omit<GoogleReviewsContainerComponentProps, "items"> & { take?: number }) => (
  <GoogleReviewsContainerComponent
    {...rest}
    items={createPendingGoogleReviews(take ?? 6)}
    args={withPendingScope(args, GOOGLE_REVIEW_ITEM_NAME)}
  />
);

export const GoogleReviewsContainerComponent = ({
  items,
  children,
  style,
  arrayName,
  blockBase,
  restProps,
  isEditor,
  appId,
  args,
  mapsUri,
  reviewLink,
  summary,
}: GoogleReviewsContainerComponentProps) => {
  const className = generateClassName();
  const indexedItems = items.map((item, index) => ({
    ...item,
    index: index + 1,
  }));

  const newArgs = {
    ...args,
    [arrayName || GOOGLE_REVIEWS_ARG]: indexedItems,
    gbpAppId: appId ?? args?.gbpAppId,
    mapsUri: mapsUri ?? args?.mapsUri,
    reviewLink: reviewLink ?? args?.reviewLink,
    reviewSummary: summary ?? args?.reviewSummary,
  };

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div className={cn(className, blockBase?.className)} id={blockBase?.id}>
        <ReaderChildren
          children={children}
          rest={{ ...restProps, args: newArgs, isEditor }}
        />
      </div>
    </>
  );
};
