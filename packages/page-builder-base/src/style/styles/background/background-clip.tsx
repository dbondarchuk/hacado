import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Scissors } from "lucide-react";
import {
  BackgroundClipSchema,
  backgroundClipStyleDefinition,
  options,
} from "./background-clip.definition";

import { StyleDefinition } from "../../types";

export const backgroundClipStyle = {
  ...backgroundClipStyleDefinition,

  icon: ({ className }) => <Scissors className={className} />,

  defaultValue: "border-box",
  renderToCSS: (value) => {
    if (!value) return null;

    return `background-clip: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");

    return (
      <Combobox
        value={value}
        onItemSelect={(value) => onChange(value as (typeof options)[number])}
        values={options.map((option) => ({
          value: option,
          label: t(`pageBuilder.styles.backgroundClip.${option}`),
        }))}
        size="sm"
        className="w-full"
      />
    );
  },
} as const satisfies StyleDefinition<typeof BackgroundClipSchema>;
