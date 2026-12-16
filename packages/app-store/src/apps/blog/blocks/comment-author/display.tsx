import { I18nText } from "@hacado/i18n/components";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import { BlogPublicAllKeys } from "../../translations/types";
import { BlogCommentAuthorReaderProps } from "./schema";

export const BlogCommentAuthorDisplay = ({
  style,
  block,
  args,
}: Pick<BlogCommentAuthorReaderProps, "style" | "block" | "args">) => {
  const authorName = args?.comment?.authorName;
  const className = generateClassName();
  const base = block.base;

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <span className={cn(className, base?.className)} id={base?.id}>
        {authorName ? (
          authorName
        ) : (
          <I18nText
            text={
              "app_blog_public.notInBlogContext" satisfies BlogPublicAllKeys
            }
          />
        )}
      </span>
    </>
  );
};
