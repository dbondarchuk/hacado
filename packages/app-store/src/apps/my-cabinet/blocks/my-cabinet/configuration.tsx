"use client";

import { AppSelectorInput, BooleanInput } from "@hacado/builder/inputs";
import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { ALL_STYLES as styles } from "@hacado/page-builder-base/style";
import { deepMemo } from "@hacado/ui/utils";
import { useCallback } from "react";
import { WAITLIST_APP_NAME } from "../../../waitlist/const";
import { MY_CABINET_APP_NAME } from "../../const";
import {
  MyCabinetAdminKeys,
  MyCabinetAdminNamespace,
  myCabinetAdminNamespace,
} from "../../translations/types";
import { MyCabinetBlockProps, MyCabinetBlockPropsDefaults } from "./schema";

export const MyCabinetBlockConfiguration = deepMemo(
  ({
    data,
    setData,
    base,
    onBaseChange,
    metadata,
    onMetadataChange,
  }: ConfigurationProps<MyCabinetBlockProps>) => {
    const t = useI18n<MyCabinetAdminNamespace, MyCabinetAdminKeys>(
      myCabinetAdminNamespace,
    );

    const updateStyle = useCallback(
      (s: unknown) =>
        setData({ ...data, style: s as MyCabinetBlockProps["style"] }),
      [setData, data],
    );

    const updateMetadata = useCallback(
      (m: Record<string, unknown>) => onMetadataChange(m),
      [onMetadataChange],
    );

    const updateProps = useCallback(
      (p: unknown) =>
        setData({ ...data, props: p as MyCabinetBlockProps["props"] }),
      [setData, data],
    );

    const appId = (metadata?.myCabinetAppId as string) ?? "";

    return (
      <StylesConfigurationPanel
        styles={data.style ?? MyCabinetBlockPropsDefaults.style}
        onStylesChange={updateStyle}
        availableStyles={styles}
        base={base}
        onBaseChange={onBaseChange}
      >
        <AppSelectorInput
          label={t("block.myCabinetAppId.label")}
          helperText={t("block.myCabinetAppId.helperText")}
          appName={MY_CABINET_APP_NAME}
          defaultValue={appId}
          onChange={(value) =>
            updateMetadata({ ...metadata, myCabinetAppId: value ?? "" })
          }
        />
        <AppSelectorInput
          label={t("block.waitlistAppId.label")}
          helperText={t("block.waitlistAppId.helperText")}
          appName={WAITLIST_APP_NAME}
          nullable
          defaultValue={(metadata?.waitlistAppId as string) ?? ""}
          onChange={(value) =>
            updateMetadata({ ...metadata, waitlistAppId: value ?? "" })
          }
        />
        <BooleanInput
          label={t("block.showTitle.label")}
          defaultValue={data.props?.showTitle ?? true}
          onChange={(value) =>
            updateProps({
              ...(data.props ?? {}),
              showTitle: value,
            })
          }
        />
        <BooleanInput
          label={t("block.scrollToTop.label")}
          defaultValue={data.props?.scrollToTop ?? true}
          onChange={(value) =>
            updateProps({
              ...(data.props ?? {}),
              scrollToTop: value,
            })
          }
        />
      </StylesConfigurationPanel>
    );
  },
);
