import { getPendingScopes, PENDING_SCOPES_ARG } from "@hacado/builder/helpers";
import { BaseReaderBlockProps, ReaderChildren } from "@hacado/builder/reader";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import { InstagramMediaContainerReaderProps } from "./schema";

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
  const indexedItems = items.map((item, index) => ({
    ...item,
    index: index + 1,
  }));

  const newArgs = {
    ...args,
    [itemName]: indexedItems,
    instagramAppId: appId ?? args?.instagramAppId,
  };

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div className={cn(className, base?.className)} id={base?.id}>
        <ReaderChildren
          children={children}
          rest={{ ...restProps, args: newArgs, isEditor }}
        />
      </div>
    </>
  );
};
