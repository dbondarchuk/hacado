"use client";

import { Highlighter, Palette } from "lucide-react";
import { ColorPickerButton } from "../../toolbar/color-picker";

import type {
  ToolbarGroupSpec,
  ToolbarPluginContext,
} from "../toolbar-context";

export function createColorToolbarGroup(
  context: ToolbarPluginContext,
): ToolbarGroupSpec {
  const { selectedStyle } = context;
  const { t, popupId, inlineStyle, setOpenPicker, openPicker } = context;
  return {
    key: "color",
    items: [
      {
        key: "textColor",
        content: (
          <ColorPickerButton
            mark="color"
            color={selectedStyle("color")}
            icon={Palette}
            tooltip={t("rte.plugins.color.toolbar")}
            onChange={(value) => {
              inlineStyle("color", value);
              setOpenPicker(null);
            }}
            open={openPicker === "color"}
            onOpenChange={(open) => setOpenPicker(open ? "color" : null)}
            onClose={() => setOpenPicker(null)}
            contentRef={(element) =>
              element?.setAttribute("data-rte-popup", popupId)
            }
          />
        ),
      },
      {
        key: "highlightColor",
        content: (
          <ColorPickerButton
            mark="backgroundColor"
            color={selectedStyle("backgroundColor")}
            icon={Highlighter}
            tooltip={t("rte.plugins.backgroundColor.toolbar")}
            onChange={(value) => {
              inlineStyle("backgroundColor", value);
              setOpenPicker(null);
            }}
            open={openPicker === "backgroundColor"}
            onOpenChange={(open) =>
              setOpenPicker(open ? "backgroundColor" : null)
            }
            onClose={() => setOpenPicker(null)}
            contentRef={(element) =>
              element?.setAttribute("data-rte-popup", popupId)
            }
          />
        ),
      },
    ],
  };
}
