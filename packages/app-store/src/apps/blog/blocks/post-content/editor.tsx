"use client";

import { BodyTextReader, isBodyTextValue } from "@hacado/rte-inline/reader";

import { useCurrentBlock, useEditorArgs } from "@hacado/builder/editor";
import { useBlockEditor } from "@hacado/builder/overlay";
import { useI18n } from "@hacado/i18n/client";
import { BlockStyle, useClassName } from "@hacado/page-builder-base/helpers";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { PlateStaticEditor } from "@hacado/rte";
import { cn } from "@hacado/ui/cn";
import { useMemo } from "react";
import {
  BlogPublicKeys,
  BlogPublicNamespace,
  blogPublicNamespace,
} from "../../translations/types";
import { resolveBlogPostDisplayContent } from "./resolve-display-content";
import { BlogPostContentProps, BlogPostContentPropsDefaults } from "./schema";

export const BlogPostContentEditor = ({
  props,
  style,
}: BlogPostContentProps) => {
  const currentBlock = useCurrentBlock<BlogPostContentProps>();
  const overlayProps = useBlockEditor(currentBlock.id);
  const args = useEditorArgs();
  const t = useI18n<BlogPublicNamespace, BlogPublicKeys>(blogPublicNamespace);

  // Get content from args.post.content
  const postContent = args?.post?.content;
  const showError = !postContent;

  const blockProps = currentBlock?.data?.props;
  const showShort =
    blockProps?.showShort ?? BlogPostContentPropsDefaults.props.showShort;

  const displayContent = useMemo(() => {
    if (!postContent || showError) {
      return postContent;
    }

    return resolveBlogPostDisplayContent(postContent, blockProps);
  }, [postContent, blockProps, showError]);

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
      {showError ? (
        <div
          className={cn(className, base?.className)}
          id={base?.id}
          {...overlayProps}
        >
          {t("notInBlogContext")}
        </div>
      ) : isBodyTextValue(displayContent) ? (
        <div
          className={cn(className, base?.className)}
          id={base?.id}
          {...overlayProps}
        >
          <BodyTextReader
            appearance="article"
            value={displayContent}
            imageZoom={false}
          />
        </div>
      ) : (
        <PlateStaticEditor
          value={displayContent}
          className={cn(className, base?.className)}
          id={base?.id}
          {...overlayProps}
        />
      )}
    </>
  );
};
