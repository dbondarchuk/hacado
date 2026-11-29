"use client";

import { AllKeys, useI18n } from "@hacado/i18n/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  useOpenState,
} from "@hacado/ui/dropdown-menu";
import { ToolbarButton } from "@hacado/ui/toolbar";
import { ShortcutWithFontFamily } from "../../shortcuts";
import { FontFamilyPicker } from "../../style/styles/typography/font-family-picker";
import { BaseStyleDictionary } from "../../style/types";

export interface FontFamilyShortcutToolbarItem {
  shortcut: ShortcutWithFontFamily<BaseStyleDictionary>;
  currentValue: string | null;
  onValueChange: (value: string) => void;
  tooltip: AllKeys;
}

export const createFontFamilyToolbarItem = <T extends BaseStyleDictionary>(
  shortcut: ShortcutWithFontFamily<T>,
  data: any,
  setData: (data: any) => void,
): FontFamilyShortcutToolbarItem => {
  const currentStyle = data.style?.[shortcut.targetStyle]?.find(
    (s: any) => !s.breakpoint?.length && !s.state?.length,
  );

  const currentValue: string | null = currentStyle?.value || null;

  const applyValue = (value: string) => {
    const newData = { ...data };
    const newStyles = { ...newData.style };
    const currentVariants = newStyles[shortcut.targetStyle];

    if (currentVariants && currentVariants.length > 0) {
      newStyles[shortcut.targetStyle] = currentVariants.map((variant: any) => ({
        ...variant,
        value,
      }));
    } else {
      newStyles[shortcut.targetStyle] = [
        {
          breakpoint: [],
          state: [],
          value,
        },
      ];
    }

    newData.style = newStyles;
    setData(newData);
  };

  return {
    shortcut: shortcut as ShortcutWithFontFamily<BaseStyleDictionary>,
    currentValue,
    onValueChange: applyValue,
    tooltip: shortcut.label,
  };
};

export const FontFamilyShortcutToolbar = ({
  shortcut,
}: {
  shortcut: FontFamilyShortcutToolbarItem;
}) => {
  const t = useI18n();
  const openState = useOpenState();

  return (
    <DropdownMenu modal={false} {...openState}>
      <DropdownMenuTrigger asChild>
        <ToolbarButton
          pressed={openState.open}
          tooltip={t(shortcut.tooltip)}
          isDropdown
          className="text-xs"
        >
          <shortcut.shortcut.icon className="size-4" />
        </ToolbarButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-[220px] p-2" align="start">
        <FontFamilyPicker
          value={shortcut.currentValue}
          onChange={shortcut.onValueChange}
          size="xs"
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
