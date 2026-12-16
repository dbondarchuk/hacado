import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { AlignVerticalSpaceBetween } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  alignContentKeys,
  AlignContentSchema,
  alignContentStyleDefinition,
} from "./align-content.definition";

export const alignContentStyle = {
  ...alignContentStyleDefinition,

  icon: ({ className }) => <AlignVerticalSpaceBetween className={className} />,
  defaultValue: "stretch",
  renderToCSS: (value) => {
    if (!value) return null;

    return `align-content: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");

    return (
      <Combobox
        values={alignContentKeys.map((align) => ({
          value: align,
          label: t(`pageBuilder.styles.alignContent.${align}`),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof AlignContentSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof AlignContentSchema>;
