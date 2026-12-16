"use client";

import { useI18n } from "@hacado/i18n/client";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import {
  BlogPublicKeys,
  BlogPublicNamespace,
  blogPublicNamespace,
} from "../../translations/types";
import { getReadingTimeLabel } from "./formats";
import { BlogPostReadTimeProps, BlogPostReadTimePropsDefaults } from "./schema";

type BlogPostReadTimeComponentProps = {
  props: BlogPostReadTimeProps["props"];
  style: BlogPostReadTimeProps["style"];
  blockBase?: { className?: string; id?: string };
  args?: { post?: { content?: unknown } };
};

export const BlogPostReadTimeComponent = ({
  props,
  style,
  blockBase,
  args,
}: BlogPostReadTimeComponentProps) => {
  const t = useI18n<BlogPublicNamespace, BlogPublicKeys>(blogPublicNamespace);
  const postContent = args?.post?.content;
  const format = props?.format ?? BlogPostReadTimePropsDefaults.props.format;
  const wordsPerMinute =
    props?.wordsPerMinute ?? BlogPostReadTimePropsDefaults.props.wordsPerMinute;

  const showError = !args?.post;
  const readingTimeLabel = showError
    ? ""
    : getReadingTimeLabel(postContent, format, wordsPerMinute, t);

  const className = generateClassName();
  const base = blockBase;

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <span className={cn(className, base?.className)} id={base?.id}>
        {showError
          ? t("notInBlogContext" satisfies BlogPublicKeys)
          : readingTimeLabel}
      </span>
    </>
  );
};
