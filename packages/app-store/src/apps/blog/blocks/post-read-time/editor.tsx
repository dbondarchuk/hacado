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
import { getReadingTimeLabel } from "./formats";
import { BlogPostReadTimeProps, BlogPostReadTimePropsDefaults } from "./schema";

export const BlogPostReadTimeEditor = ({
  props,
  style,
}: BlogPostReadTimeProps) => {
  const currentBlock = useCurrentBlock<BlogPostReadTimeProps>();
  const overlayProps = useBlockEditor(currentBlock.id);
  const args = useEditorArgs();
  const t = useI18n<BlogPublicNamespace, BlogPublicKeys>(blogPublicNamespace);

  const format =
    currentBlock?.data?.props?.format ??
    BlogPostReadTimePropsDefaults.props.format;

  const wordsPerMinute =
    currentBlock?.data?.props?.wordsPerMinute ??
    BlogPostReadTimePropsDefaults.props.wordsPerMinute;

  const postContent = args?.post?.content;
  const showError = !args?.post;
  const readingTimeLabel = showError
    ? ""
    : getReadingTimeLabel(postContent, format, wordsPerMinute, t);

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
        {showError ? t("notInBlogContext") : readingTimeLabel}
      </span>
    </>
  );
};
