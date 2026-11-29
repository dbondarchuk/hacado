import { Type } from "lucide-react";
import { AllStylesSchemas } from "../../style";
import { ShortcutWithFontFamily } from "../types";

export const fontFamilyShortcut: ShortcutWithFontFamily<
  Pick<AllStylesSchemas, "fontFamily">
> = {
  label: "builder.pageBuilder.shortcuts.fontFamily",
  icon: Type,
  inputType: "font-family",
  targetStyle: "fontFamily",
};
