import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { AlignHorizontalJustifyCenter } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  justifyContentKeys,
  JustifyContentSchema,
  justifyContentStyleDefinition,
} from "./justify-content.definition";

export const justifyContentStyle = {
  ...justifyContentStyleDefinition,

  icon: ({ className }) => (
    <AlignHorizontalJustifyCenter className={className} />
  ),
  defaultValue: "flex-start",
  renderToCSS: (value) => {
    if (!value) return null;

    return `justify-content: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");

    return (
      <Combobox
        values={justifyContentKeys.map((justify) => ({
          value: justify,
          label: t(`pageBuilder.styles.justifyContent.${justify}`),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof JustifyContentSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof JustifyContentSchema>;
