"use client";

import { type ColorInput } from "@hacado/builder/inputs";
import { useI18n } from "@hacado/i18n/client";
import type { BuilderKeys } from "@hacado/i18n/keys";
import { DistributiveOmit } from "@hacado/types/utils";
import { Button } from "@hacado/ui/button";
import { Combobox } from "@hacado/ui/combobox";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import { Sketch } from "@uiw/react-color";
import { Plus } from "lucide-react";
import React from "react";
import { COLORS_LIST } from "../../style/helpers/colors";

type Props = DistributiveOmit<
  React.ComponentProps<typeof ColorInput>,
  "label" | "defaultValue"
> & {
  defaultValue: string | null | undefined;
  allowTransparent?: boolean;
  dontAllowCurrentColor?: boolean;
  /** When supplied, an unset value is distinct from an explicit default. */
  inheritLabel?: string;
};

export const ColorExtendedInput: React.FC<Props> = ({
  defaultValue,
  onChange,
  nullable,
  allowTransparent = true,
  dontAllowCurrentColor = false,
  inheritLabel,
}) => {
  const [value, setValue] = React.useState<string | null | undefined>(
    defaultValue,
  );

  const t = useI18n("builder");
  const getSelectValue = (value?: string | null) =>
    !value && nullable
      ? value === undefined && inheritLabel
        ? "inherit"
        : "default"
      : value?.startsWith("var") ||
          (allowTransparent && value === "transparent") ||
          value === "currentColor"
        ? value
        : "custom";

  const [selectValue, setSelectValue] = React.useState<string | undefined>(
    getSelectValue(value),
  );

  const isCustom = selectValue === "custom";

  React.useEffect(() => {
    if (value !== defaultValue) {
      setValue(defaultValue);
      setSelectValue(getSelectValue(defaultValue));
    }
  }, [defaultValue, setValue]);

  const onSelectValueChange = React.useCallback(
    (val: string | undefined) => {
      const selection = val ?? (inheritLabel ? "inherit" : undefined);
      setSelectValue(selection);

      const newValue =
        selection === "inherit"
          ? undefined
          : selection === "default"
            ? null
            : selection === "custom"
              ? "0 0% 100%"
              : selection;

      setValue(newValue);
      onChange(newValue as any as string);
    },
    [inheritLabel, onChange],
  );

  const colorOptions = COLORS_LIST.filter(
    (c) =>
      (!allowTransparent ? c.value !== "transparent" : true) &&
      (dontAllowCurrentColor ? c.value !== "currentColor" : true),
  );

  const renderOpenButton = () => {
    if (value) {
      return (
        <Button
          variant="ghost"
          size="sm"
          className="border border-secondary w-8"
          style={{ background: `hsl(${value})` }}
        />
      );
    }

    return (
      <Button
        variant="ghost"
        size="sm"
        className="bg-background border border-secondary w-8"
      >
        <Plus size={16} />
      </Button>
    );
  };

  return (
    <div className="flex w-full">
      <Popover>
        <div className="flex flex-row gap-1 w-full">
          <Combobox
            value={selectValue ?? undefined}
            onItemSelect={(val: string | undefined) => onSelectValueChange(val)}
            className="w-full flex-grow"
            size="sm"
            searchLabel={t("pageBuilder.styles.colors.custom")}
            values={[
              ...(nullable && inheritLabel
                ? [{ value: "inherit", label: inheritLabel }]
                : []),
              ...(nullable
                ? [
                    {
                      value: "default",
                      label: t("pageBuilder.styles.colors.default"),
                    },
                  ]
                : []),
              ...colorOptions.map((c) => ({
                value: c.value,
                label: t(`pageBuilder.styles.colors.${c.key}` as BuilderKeys),
              })),
              {
                value: "custom",
                label: t("pageBuilder.styles.colors.custom"),
              },
            ]}
            allowClear={nullable}
          />
          {isCustom && (
            <PopoverTrigger asChild>{renderOpenButton()}</PopoverTrigger>
          )}
        </div>
        <PopoverContent className="bg-transparent border-none shadow-none w-fit">
          <Sketch
            color={value || undefined}
            disableAlpha
            onChange={(c) => {
              const color = `${c.hsl.h.toFixed(0)} ${c.hsl.s.toFixed(1)}% ${c.hsl.l.toFixed(1)}%`;
              setValue(color);
              onChange(color);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
};
