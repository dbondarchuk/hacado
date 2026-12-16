import { BaseReaderBlockProps, ReaderChildren } from "@hacado/builder/reader";
import { I18nText } from "@hacado/i18n/components";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import { BlogCommentsContext, BlogPost } from "../../models";
import { BlogPublicAllKeys } from "../../translations/types";
import { BlogPostContainerReaderProps } from "./schema";

type BlogPostContainerComponentProps = {
  post: BlogPost | null;
  error: BlogPublicAllKeys | null;
  postLink: string | null;
  children: BlogPostContainerReaderProps["props"]["children"];
  style: BlogPostContainerReaderProps["style"];
  blockBase?: { className?: string; id?: string };
  restProps: {} & {
    ReaderBlock: React.ComponentType<BaseReaderBlockProps<any>>;
  };
  isEditor?: boolean;
  args?: BlogCommentsContext & Record<string, unknown>;
  appId?: string;
};

export const BlogPostContainerComponent = async ({
  post,
  error,
  postLink,
  children,
  style,
  blockBase,
  restProps,
  isEditor,
  args,
  appId,
}: BlogPostContainerComponentProps) => {
  const className = generateClassName();
  const base = blockBase;

  // Inject post and postLink into args for child blocks
  const newArgs = {
    ...args,
    post,
    postLink,
    blogAppId: appId ?? args?.blogAppId,
    blogCommentsConfig: args?.blogCommentsConfig,
  };

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div className={cn(className, base?.className)} id={base?.id}>
        {error ? (
          <span>
            <I18nText text={error} />
          </span>
        ) : (
          <ReaderChildren
            children={children.filter((child) => !!child)}
            rest={{ ...restProps, args: newArgs, isEditor }}
          />
        )}
      </div>
    </>
  );
};
