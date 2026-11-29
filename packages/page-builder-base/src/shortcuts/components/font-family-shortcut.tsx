import { StyleValue } from "../../style/css-renderer";
import { FontFamilyPicker } from "../../style/styles/typography/font-family-picker";
import { BaseStyleDictionary } from "../../style/types";
import { ShortcutWithFontFamily } from "../types";

export const FontFamilyShortcut = <T extends BaseStyleDictionary>({
  shortcut,
  styles,
  onStylesChange,
}: {
  shortcut: ShortcutWithFontFamily<T>;
  styles: StyleValue<T>;
  onStylesChange: (styles: StyleValue<T>) => void;
}) => {
  const currentStyle = styles[shortcut.targetStyle]?.find(
    (s) => !s.breakpoint?.length && !s.state?.length,
  );

  const currentValue =
    typeof currentStyle?.value === "string" ? currentStyle.value : null;

  const handleValueChange = (value: string) => {
    const newStyles = { ...styles };
    const currentVariants = newStyles[shortcut.targetStyle];

    if (currentVariants && currentVariants.length > 0) {
      newStyles[shortcut.targetStyle] = currentVariants.map((variant) => ({
        ...variant,
        value,
      })) as StyleValue<T>[keyof T];
    } else {
      newStyles[shortcut.targetStyle] = [
        {
          breakpoint: [],
          state: [],
          value,
        },
      ] as unknown as StyleValue<T>[keyof T];
    }

    onStylesChange(newStyles);
  };

  return (
    <FontFamilyPicker
      value={currentValue}
      onChange={handleValueChange}
      size="xs"
    />
  );
};
