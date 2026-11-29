import { ToolbarToggle } from "@hacado/builder/toolbars";
import { ConfigurationProps } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import {
  backgroundColorShortcut,
  colorShortcut,
} from "@hacado/page-builder-base/shortcuts";
import { FontFamilyPicker } from "@hacado/page-builder-base/style";
import { ColorShortcutToolbar } from "@hacado/page-builder-base/toolbars";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  useOpenState,
} from "@hacado/ui/dropdown-menu";
import { ToolbarButton } from "@hacado/ui/toolbar";
import { AlignHorizontalSpaceAround, Type } from "lucide-react";
import { PageLayoutProps } from "./schema";

const LayoutFontFamilyMenu = (props: ConfigurationProps<PageLayoutProps>) => {
  const t = useI18n();
  const openState = useOpenState();

  return (
    <DropdownMenu modal={false} {...openState}>
      <DropdownMenuTrigger asChild>
        <ToolbarButton
          pressed={openState.open}
          tooltip={t("builder.pageBuilder.styles.properties.fontFamily")}
          isDropdown
          className="text-xs"
        >
          <Type className="size-4" />
        </ToolbarButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-[220px] p-2" align="start">
        <FontFamilyPicker
          value={props.data?.fontFamily}
          onChange={(value) =>
            props.setData({ ...props.data, fontFamily: value as any })
          }
          size="xs"
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export const PageLayoutToolbar = (
  props: ConfigurationProps<PageLayoutProps>,
) => {
  const t = useI18n("builder");
  return (
    <>
      <ToolbarToggle
        tooltip={t("pageBuilder.blocks.pageLayout.fullWidth")}
        property="fullWidth"
        {...props}
        icon={<AlignHorizontalSpaceAround />}
      />
      <LayoutFontFamilyMenu {...props} />
      <ColorShortcutToolbar
        shortcut={{
          shortcut: colorShortcut,
          currentColorValue: props.data.textColor ?? null,
          onValueChange: (value) =>
            props.setData({ ...props.data, textColor: value }),
          tooltip: "builder.pageBuilder.styles.properties.color",
        }}
      />
      <ColorShortcutToolbar
        shortcut={{
          shortcut: backgroundColorShortcut,
          currentColorValue: props.data.backgroundColor ?? null,
          onValueChange: (value) =>
            props.setData({ ...props.data, backgroundColor: value }),
          tooltip: "builder.pageBuilder.styles.properties.backgroundColor",
        }}
      />
    </>
  );
};
