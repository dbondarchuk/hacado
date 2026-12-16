"use client";

import { ConfigurationProps } from "@hacado/builder/types";
import { StylesConfigurationPanel } from "@hacado/page-builder-base/configuration-panel";
import { deepMemo } from "@hacado/ui/utils";
import { useCallback } from "react";
import { FluidLayoutProps } from "./schema";
import { fluidLayoutShortcuts } from "./shortcuts";
import { styles } from "./styles";

export const FluidLayoutConfiguration = deepMemo(
  ({
    data,
    setData,
    base,
    onBaseChange,
  }: ConfigurationProps<FluidLayoutProps>) => {
    const updateStyle = useCallback(
      (s: unknown) =>
        setData({ ...data, style: s as FluidLayoutProps["style"] }),
      [setData, data],
    );

    return (
      <StylesConfigurationPanel
        styles={data.style ?? {}}
        onStylesChange={updateStyle}
        availableStyles={styles}
        shortcuts={fluidLayoutShortcuts}
        base={base}
        onBaseChange={onBaseChange}
      />
    );
  },
);
