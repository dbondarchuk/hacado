import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Palette } from "lucide-react";
import {
  BackgroundBlendModeSchema,
  backgroundBlendModeStyleDefinition,
  options,
} from "./background-blend-mode.definition";

import { StyleDefinition } from "../../types";

export const backgroundBlendModeStyle = {
  ...backgroundBlendModeStyleDefinition,

  icon: ({ className }) => <Palette className={className} />,

  defaultValue: "normal",
  renderToCSS: (value) => {
    if (!value) return null;

    return `background-blend-mode: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");

    return (
      <Combobox
        value={value}
        onItemSelect={(value) => onChange(value as (typeof options)[number])}
        values={options.map((option) => ({
          value: option,
          label: t(`pageBuilder.styles.backgroundBlendMode.${option}`),
        }))}
        size="sm"
        className="w-full"
      />
    );
  },
} as const satisfies StyleDefinition<typeof BackgroundBlendModeSchema>;
