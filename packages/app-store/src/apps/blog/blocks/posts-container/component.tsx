import { BaseReaderBlockProps, ReaderChildren } from "@hacado/builder/reader";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import { BlogPost } from "../../models";
import { BlogPostsContainerReaderProps } from "./schema";

type BlogPostsContainerComponentProps = {
  posts: BlogPost[];
  totalPosts: number;
  page: number;
  postsPerPage: number;
  tag?: string;
  children: BlogPostsContainerReaderProps["props"]["children"];
  style: BlogPostsContainerReaderProps["style"];
  blockBase?: { className?: string; id?: string };
  restProps: {} & {
    ReaderBlock: React.ComponentType<BaseReaderBlockProps<any>>;
  };
  isEditor?: boolean;
  appId?: string;
  args?: any;
};

export const BlogPostsContainerComponent = ({
  posts,
  totalPosts,
  page,
  postsPerPage,
  tag,
  children,
  style,
  blockBase,
  restProps,
  isEditor,
  appId,
  args,
}: BlogPostsContainerComponentProps) => {
  const className = generateClassName();
  const base = blockBase;

  // Inject posts and pagination data into args for child blocks
  const newArgs = {
    ...args,
    posts,
    totalPosts,
    page,
    tag,
    postsPerPage,
    blogAppId: appId ?? args?.blogAppId,
    blogCommentsConfig: args?.blogCommentsConfig,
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
