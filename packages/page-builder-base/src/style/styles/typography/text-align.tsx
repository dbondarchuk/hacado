import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { AlignLeft } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  textAlignKeys,
  TextAlignSchema,
  textAlignStyleDefinition,
} from "./text-align.definition";

export const textAlignStyle = {
  ...textAlignStyleDefinition,

  icon: ({ className }) => <AlignLeft className={className} />,
  defaultValue: "left",
  renderToCSS: (value) => {
    if (!value) return null;

    return `text-align: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={textAlignKeys.map((align) => ({
          value: align,
          shortLabel: t(`pageBuilder.styles.textAlign.${align}`),
          label: (
            <span style={{ textAlign: align }} className="w-full">
              {t(`pageBuilder.styles.textAlign.${align}`)}
            </span>
          ),
        }))}
        value={value}
        onItemSelect={(val) => onChange(val as z.infer<typeof TextAlignSchema>)}
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof TextAlignSchema>;
