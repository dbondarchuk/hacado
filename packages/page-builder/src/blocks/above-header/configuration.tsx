"use client";

import { SelectInput } from "@hacado/builder/inputs";
import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { AboveHeaderProps } from "./schema";
import { shortcuts } from "./shortcuts";
import { styles } from "./styles";

export const AboveHeaderConfiguration = ({
  data,
  setData,
  base,
  onBaseChange,
}: ConfigurationProps<AboveHeaderProps>) => {
  const t = useI18n("builder");
  return (
    <StylesConfigurationPanel
      styles={data.style ?? {}}
      onStylesChange={(style) =>
        setData({ ...data, style: style as AboveHeaderProps["style"] })
      }
      availableStyles={styles}
      shortcuts={shortcuts}
      base={base}
      onBaseChange={onBaseChange}
    >
      <SelectInput
        label={t("pageBuilder.blocks.aboveHeader.position")}
        defaultValue={data.props.position}
        onChange={(position) =>
          setData({
            ...data,
            props: { ...data.props, position: position as "static" | "sticky" },
          })
        }
        options={[
          {
            value: "static",
            label: t("pageBuilder.blocks.aboveHeader.static"),
          },
          {
            value: "sticky",
            label: t("pageBuilder.blocks.aboveHeader.sticky"),
          },
        ]}
      />
    </StylesConfigurationPanel>
  );
};
