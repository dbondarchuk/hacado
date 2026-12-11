import { getPendingScopes, PENDING_SCOPES_ARG } from "@hacado/builder/helpers";
import { BaseReaderBlockProps } from "@hacado/builder/reader";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import { Fragment } from "react";
import { InstagramMediaContainerReaderProps, styles } from "./schema";

export type InstagramBlockMediaItem = {
  id: string;
  type: "photo" | "video";
  isPhoto: boolean;
  isVideo: boolean;
  /** A video shown as its cover image; `type` is "photo". */
  fromVideo?: boolean;
  url: string;
  posterUrl?: string;
  caption?: string;
  permalink?: string;
  timestamp?: string;
  alt?: string;
  slideIndex?: number;
  likes?: number;
  /** 1-based position in the rendered gallery. */
  index?: number;
};

type InstagramMediaContainerComponentProps = {
  items: InstagramBlockMediaItem[];
  children: InstagramMediaContainerReaderProps["props"]["children"];
  style: InstagramMediaContainerReaderProps["style"];
  itemName: string;
  blockBase?: { className?: string; id?: string };
  restProps: {} & {
    ReaderBlock: React.ComponentType<BaseReaderBlockProps<any>>;
  };
  isEditor?: boolean;
  appId?: string;
  args?: any;
};

/**
 * Args for one rendered item: the item under `itemName` with a 1-based `index`,
 * plus the same number as `{itemName}Index`.
 */
export const instagramItemArgs = (
  args: any,
  itemName: string,
  item: InstagramBlockMediaItem | undefined,
  index: number,
) => ({
  ...args,
  [itemName]: item ? { ...item, index: index + 1 } : item,
  [`${itemName}Index`]: index + 1,
});

export const createPendingInstagramItems = (
  count: number,
): InstagramBlockMediaItem[] =>
  Array.from({ length: Math.max(1, count) }, (_, index) => ({
    id: `pending-${index}`,
    type: "photo",
    isPhoto: true,
    isVideo: false,
    url: "",
  }));

export const withPendingScope = (args: any, itemName: string) => ({
  ...args,
  [PENDING_SCOPES_ARG]: [...getPendingScopes(args), itemName],
});

/** The gallery's own child template with placeholder items; bound blocks draw skeletons. */
export const InstagramMediaContainerSkeleton = ({
  take,
  args,
  itemName,
  ...rest
}: Omit<InstagramMediaContainerComponentProps, "items"> & {
  take?: number;
}) => (
  <InstagramMediaContainerComponent
    {...rest}
    itemName={itemName}
    items={createPendingInstagramItems(take ?? 10)}
    args={withPendingScope(args, itemName)}
  />
);

export const InstagramMediaContainerComponent = ({
  items,
  children,
  style,
  itemName,
  blockBase,
  restProps,
  isEditor,
  appId,
  args,
}: InstagramMediaContainerComponentProps) => {
  const className = generateClassName();
  const base = blockBase;

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div className={cn(className, base?.className)} id={base?.id}>
        {items.map((item, index) => {
          const newArgs = instagramItemArgs(
            { ...args, instagramAppId: appId ?? args?.instagramAppId },
            itemName,
            item,
            index,
          );

          return (
            <Fragment key={item.id}>
              {children.map((child) => (
                <restProps.ReaderBlock
                  key={`${item.id}:${child.id}`}
                  {...restProps}
                  block={child}
                  args={newArgs}
                  isEditor={isEditor}
                />
              ))}
            </Fragment>
          );
        })}
      </div>
    </>
  );
};
