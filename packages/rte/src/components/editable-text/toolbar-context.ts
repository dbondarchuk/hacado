import type { BuilderKeys } from "@hacado/i18n/keys";
import type React from "react";
import { normalizeFontFamily } from "../../lib/text-format-styles";
import {
  activeCustomFamily,
  FONT_FAMILIES,
} from "../../plugins/fontFamily/toolbar";
import type { EditableTextController } from "./use-editable-text-controller";

type SelectionContext = {
  selectedStyle: (property: string) => string | undefined;
  fontSize: string | undefined;
  fontFamily: string | undefined;
  fontWeight: string | undefined;
  normalizeFamily: typeof normalizeFontFamily;
  familyOption:
    | ""
    | {
        name: string;
        label: BuilderKeys;
        value: string;
      }
    | undefined;
  customFamily: string | undefined;
  customSelected: boolean;
  menuViewportStyle: React.CSSProperties;
};

function selectionContext(editor: EditableTextController): SelectionContext {
  const { selectedStyles } = editor;
  const selectedStyle = (property: string) => {
    const values = selectedStyles[property];
    return values?.length &&
      values.every((value) => value === values[0]) &&
      values[0] !== "inherit"
      ? values[0]
      : undefined;
  };

  const fontSize = selectedStyle("fontSize");
  const fontFamily = selectedStyle("fontFamily");
  const fontWeight = selectedStyle("fontWeight");
  const normalizeFamily = normalizeFontFamily;

  const familyOption =
    fontFamily &&
    FONT_FAMILIES.find(
      (font) => normalizeFamily(font.value) === normalizeFamily(fontFamily),
    );

  const customFamily = familyOption
    ? undefined
    : activeCustomFamily(fontFamily);

  const customSelected = selectedStyles.fontFamily?.some(
    (value) =>
      activeCustomFamily(value) &&
      !FONT_FAMILIES.some(
        (font) => normalizeFamily(font.value) === normalizeFamily(value),
      ),
  );

  const menuViewportStyle: React.CSSProperties = {
    maxWidth: "calc(100vw - 16px)",
    minWidth: "min(8rem, calc(100vw - 16px))",
  };

  return {
    selectedStyle,
    fontSize,
    fontFamily,
    fontWeight,
    normalizeFamily,
    familyOption,
    customFamily,
    customSelected,
    menuViewportStyle,
  };
}

export type ToolbarPluginContext = EditableTextController & SelectionContext;

export type ToolbarGroupSpec = {
  key: string;
  items: { key: string; content: React.ReactNode }[];
};

export function createToolbarPluginContext(
  editor: EditableTextController,
): ToolbarPluginContext {
  return { ...editor, ...selectionContext(editor) };
}
