import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Maximize2 } from "lucide-react";
import {
  BackgroundSizeSchema,
  backgroundSizeStyleDefinition,
  options,
} from "./background-size.definition";

import { StyleDefinition } from "../../types";

export const backgroundSizeStyle = {
  ...backgroundSizeStyleDefinition,

  icon: ({ className }) => <Maximize2 className={className} />,

  defaultValue: "auto",
  renderToCSS: (value) => {
    if (!value) return null;

    return `background-size: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");

    return (
      <Combobox
        value={value}
        onItemSelect={(value) => onChange(value as (typeof options)[number])}
        values={options.map((option) => ({
          value: option,
          label: t(`pageBuilder.styles.backgroundSize.${option}`),
        }))}
        size="sm"
        className="w-full"
      />
    );
  },
} as const satisfies StyleDefinition<typeof BackgroundSizeSchema>;
