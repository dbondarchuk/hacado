"use client";

import {
  AppSelectorInput,
  BooleanInput,
  PageInput,
} from "@hacado/builder/inputs";
import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { deepMemo } from "@hacado/ui/utils";
import { useCallback } from "react";
import { BLOG_APP_NAME } from "../../const";
import {
  BlogAdminKeys,
  BlogAdminNamespace,
  blogAdminNamespace,
} from "../../translations/types";
import { containerShortcuts } from "../shortcuts";
import {
  BlogPostContainerProps,
  BlogPostContainerPropsDefaults,
} from "./schema";

export const BlogPostContainerConfiguration = deepMemo(
  ({
    data,
    setData,
    base,
    onBaseChange,
    metadata,
    onMetadataChange,
  }: ConfigurationProps<BlogPostContainerProps>) => {
    const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);
    const updateStyle = useCallback(
      (s: unknown) =>
        setData({ ...data, style: s as BlogPostContainerProps["style"] }),
      [setData, data],
    );

    const updateProps = useCallback(
      (p: unknown) =>
        setData({ ...data, props: p as BlogPostContainerProps["props"] }),
      [setData, data],
    );

    const updateMetadata = useCallback(
      (m: Record<string, any>) => onMetadataChange(m),
      [onMetadataChange],
    );

    const postUrl =
      data.props?.postUrl ?? BlogPostContainerPropsDefaults.props.postUrl;

    return (
      <StylesConfigurationPanel
        styles={data.style ?? {}}
        onStylesChange={updateStyle}
        availableStyles={styles}
        shortcuts={containerShortcuts}
        base={base}
        onBaseChange={onBaseChange}
      >
        <AppSelectorInput
          label={t("block.blogAppId.label")}
          helperText={t("block.blogAppId.helperText")}
          defaultValue={metadata?.blogAppId ?? ""}
          appName={BLOG_APP_NAME}
          nullable
          onChange={(value) =>
            updateMetadata({ ...metadata, blogAppId: value })
          }
        />
        <PageInput
          label={t("block.postContainer.postUrl.label" satisfies BlogAdminKeys)}
          defaultValue={postUrl}
          onChange={(url) =>
            updateProps({ ...data.props, postUrl: url ?? postUrl })
          }
          helperText={t(
            "block.postContainer.postUrl.helperText" satisfies BlogAdminKeys,
          )}
        />
        <div className="flex flex-col gap-1">
          <BooleanInput
            label={t("block.postContainer.generateJsonLd.label")}
            defaultValue={data.props?.generateJsonLd ?? false}
            onChange={(value) =>
              updateProps({ ...data.props, generateJsonLd: value })
            }
          />
          <p className="text-xs text-muted-foreground">
            {t("block.postContainer.generateJsonLd.helperText")}
          </p>
        </div>
      </StylesConfigurationPanel>
    );
  },
);
