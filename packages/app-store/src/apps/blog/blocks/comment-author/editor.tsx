"use client";

import { useCurrentBlock, useEditorArgs } from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { useI18n } from "@hacado/i18n/client";
import { BlockStyle, useClassName } from "@hacado/page-builder-base/helpers";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import {
  BlogPublicKeys,
  BlogPublicNamespace,
  blogPublicNamespace,
} from "../../translations/types";
import { blogCommentFixtures } from "../comment-fixtures";
import { BlogCommentAuthorProps } from "./schema";

export const BlogCommentAuthorEditor = ({ style }: BlogCommentAuthorProps) => {
  const currentBlock = useCurrentBlock<BlogCommentAuthorProps>();
  const overlayProps = useBlockEditor(currentBlock.id);
  const args = useEditorArgs();
  const t = useI18n<BlogPublicNamespace, BlogPublicKeys>(blogPublicNamespace);

  const authorName =
    args?.comment?.authorName ??
    args?._item?.authorName ??
    blogCommentFixtures[0]?.authorName;

  const className = useClassName();
  const base = currentBlock?.base;

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={style}
        isEditor
      />
      <span
        className={cn(className, base?.className)}
        id={base?.id}
        {...overlayProps}
      >
        {authorName ?? t("notInBlogContext")}
      </span>
    </>
  );
};
