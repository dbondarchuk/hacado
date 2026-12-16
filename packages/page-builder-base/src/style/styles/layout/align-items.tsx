import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { AlignVerticalJustifyCenter } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  alignItemsKeys,
  AlignItemsSchema,
  alignItemsStyleDefinition,
} from "./align-items.definition";

export const alignItemsStyle = {
  ...alignItemsStyleDefinition,

  icon: ({ className }) => <AlignVerticalJustifyCenter className={className} />,
  defaultValue: "stretch",
  renderToCSS: (value) => {
    if (!value) return null;

    return `align-items: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");

    return (
      <Combobox
        values={alignItemsKeys.map((align) => ({
          value: align,
          label: t(`pageBuilder.styles.alignItems.${align}`),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof AlignItemsSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof AlignItemsSchema>;
