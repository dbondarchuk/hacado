import { getPendingScopes, PENDING_SCOPES_ARG } from "@hacado/builder/helpers";
import { BaseReaderBlockProps, ReaderChildren } from "@hacado/builder/reader";
import { I18nText } from "@hacado/i18n/components";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import type { GbpReviewItem, GbpReviewSummary } from "../../models";
import { GoogleBusinessProfileAdminAllKeys } from "../../translations/types";
import { GoogleReviewsContainerReaderProps } from "./schema";

export type GoogleReviewBlockItem = GbpReviewItem & { index?: number };

type GoogleReviewsContainerComponentProps = {
  items: GoogleReviewBlockItem[];
  children: GoogleReviewsContainerReaderProps["props"]["children"];
  style: GoogleReviewsContainerReaderProps["style"];
  itemName: string;
  blockBase?: { className?: string; id?: string };
  restProps: {} & {
    ReaderBlock: React.ComponentType<BaseReaderBlockProps<any>>;
  };
  isEditor?: boolean;
  appId?: string;
  args?: any;
  mapsUri?: string;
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
  itemName,
  ...rest
}: Omit<GoogleReviewsContainerComponentProps, "items"> & { take?: number }) => (
  <GoogleReviewsContainerComponent
    {...rest}
    itemName={itemName}
    items={createPendingGoogleReviews(take ?? 6)}
    args={withPendingScope(args, itemName)}
  />
);

export const GoogleReviewsContainerComponent = ({
  items,
  children,
  style,
  itemName,
  blockBase,
  restProps,
  isEditor,
  appId,
  args,
  mapsUri,
  summary,
}: GoogleReviewsContainerComponentProps) => {
  const className = generateClassName();
  const indexedItems = items.map((item, index) => ({
    ...item,
    index: index + 1,
  }));

  const newArgs = {
    ...args,
    [itemName]: indexedItems,
    gbpAppId: appId ?? args?.gbpAppId,
  };

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div className={cn(className, blockBase?.className)} id={blockBase?.id}>
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path
              fill="#4285F4"
              d="M21.6 12.23c0-.74-.07-1.45-.19-2.13H12v4.03h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.23c1.89-1.74 2.99-4.3 2.99-7.42Z"
            />
            <path
              fill="#34A853"
              d="M12 22c2.7 0 4.96-.9 6.62-2.35l-3.23-2.5c-.9.6-2.04.96-3.39.96-2.6 0-4.81-1.76-5.6-4.12H3.07v2.58A10 10 0 0 0 12 22Z"
            />
            <path
              fill="#FBBC05"
              d="M6.4 13.99A6 6 0 0 1 6.08 12c0-.69.12-1.36.32-1.99V7.43H3.07A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.57l3.33-2.58Z"
            />
            <path
              fill="#EA4335"
              d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.97 14.7 2 12 2A10 10 0 0 0 3.07 7.43l3.33 2.58C7.19 7.72 9.4 5.96 12 5.96Z"
            />
          </svg>
          {mapsUri ? (
            <a href={mapsUri} target="_blank" rel="noreferrer">
              <I18nText
                text={
                  "app_google-business-profile_admin.block.attribution" satisfies GoogleBusinessProfileAdminAllKeys
                }
              />
            </a>
          ) : (
            <I18nText
              text={
                "app_google-business-profile_admin.block.attribution" satisfies GoogleBusinessProfileAdminAllKeys
              }
            />
          )}
          {summary && summary.reviewCount > 0 ? (
            <span>
              {summary.averageRating.toFixed(1)} · {summary.reviewCount}
            </span>
          ) : null}
        </div>
        <ReaderChildren
          children={children}
          rest={{ ...restProps, args: newArgs, isEditor }}
        />
      </div>
    </>
  );
};
