"use client";

import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { RawNumberInput } from "@hacado/page-builder-base/style-inputs";
import { deepMemo } from "@hacado/ui/utils";
import { useCallback } from "react";
import {
  BlogAdminKeys,
  BlogAdminNamespace,
  blogAdminNamespace,
} from "../../translations/types";
import { containerShortcuts } from "../shortcuts";
import { BlogCommentsContainerProps } from "./schema";

export const BlogCommentsContainerConfiguration = deepMemo(
  ({
    data,
    setData,
    base,
    onBaseChange,
  }: ConfigurationProps<BlogCommentsContainerProps>) => {
    const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);

    const updateStyle = useCallback(
      (s: unknown) =>
        setData({ ...data, style: s as BlogCommentsContainerProps["style"] }),
      [setData, data],
    );

    const updateProps = useCallback(
      (p: unknown) =>
        setData({ ...data, props: p as BlogCommentsContainerProps["props"] }),
      [setData, data],
    );

    return (
      <StylesConfigurationPanel
        styles={data.style ?? {}}
        onStylesChange={updateStyle}
        availableStyles={styles}
        shortcuts={containerShortcuts}
        base={base}
        onBaseChange={onBaseChange}
      >
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t(
              "block.commentsContainer.commentsPerPage.label" satisfies BlogAdminKeys,
            )}
          </label>
          <RawNumberInput
            iconLabel={<></>}
            value={data.props?.commentsPerPage ?? 10}
            setValue={(value: number | null) =>
              updateProps({
                ...data.props,
                commentsPerPage: value ?? 10,
              })
            }
            step={1}
            min={1}
            max={100}
            options={[5, 10, 20, 50]}
            nullable
          />
        </div>
      </StylesConfigurationPanel>
    );
  },
);
