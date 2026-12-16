import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { WrapText } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  flexWrapKeys,
  FlexWrapSchema,
  flexWrapStyleDefinition,
} from "./flex-wrap.definition";

export const flexWrapStyle = {
  ...flexWrapStyleDefinition,

  icon: ({ className }) => <WrapText className={className} />,
  defaultValue: "nowrap",
  renderToCSS: (value) => {
    if (!value) return null;

    return `flex-wrap: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");

    return (
      <Combobox
        values={flexWrapKeys.map((wrap) => ({
          value: wrap,
          label: t(`pageBuilder.styles.flexWrap.${wrap}`),
        }))}
        value={value}
        onItemSelect={(val) => onChange(val as z.infer<typeof FlexWrapSchema>)}
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof FlexWrapSchema>;
