import { RawDoubleNumberInput } from "@hacado/builder/inputs";
import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Proportions } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  AspectRatioSchema,
  aspectRatioStyleDefinition,
  predefinedOptions,
} from "./aspect-ratio.definition";

// Schema for custom X/Y coordinates

// Union schema for both predefined and custom values

type AspectRatioValue = z.infer<typeof AspectRatioSchema>;

export const aspectRatioStyle = {
  ...aspectRatioStyleDefinition,

  icon: ({ className }) => <Proportions className={className} />,

  defaultValue: { x: 1, y: 1 } as AspectRatioValue,
  renderToCSS: (value) => {
    if (!value) return null;
    if (typeof value === "string") {
      return `aspect-ratio: ${value};`;
    }

    if (typeof value === "object" && value !== null) {
      const x = value.x ?? 1;
      const y = value.y ?? 1;
      return `aspect-ratio: ${x} / ${y};`;
    }

    return null;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");

    // Determine if current value is custom or predefined
    const isCustom = typeof value === "object" && value !== null;

    const handlePredefinedChange = (newValue: string) => {
      if (newValue === "custom") {
        onChange({ x: 1, y: 1 });
      } else {
        onChange(newValue as (typeof predefinedOptions)[number]);
      }
    };

    const handleCustomChange = (field: "x" | "y", newValue: number | null) => {
      const currentCustom = isCustom ? value : { x: 1, y: 1 };
      onChange({ ...currentCustom, [field]: newValue });
    };

    return (
      <div className="space-y-3">
        {/* Combobox with predefined options + custom */}
        <Combobox
          value={
            isCustom ? "custom" : typeof value === "string" ? value : "initial"
          }
          onItemSelect={handlePredefinedChange}
          values={[
            ...predefinedOptions.map((option) => ({
              value: option,
              label: t(`pageBuilder.styles.aspectRatio.${option}`),
            })),
            {
              value: "custom",
              label: t("pageBuilder.styles.aspectRatio.custom"),
            },
          ]}
          size="sm"
          className="w-full"
        />

        {/* Custom X/Y inputs */}
        {isCustom && (
          <RawDoubleNumberInput
            prefix1=""
            prefix2=""
            defaultValue1={value.x ?? 1}
            defaultValue2={value.y ?? 1}
            onChange1={(x) => handleCustomChange("x", x)}
            onChange2={(y) => handleCustomChange("y", y)}
            nullable={false}
            size="sm"
            unit=""
            x="/"
            asRow
          />
        )}
      </div>
    );
  },
} as const satisfies StyleDefinition<typeof AspectRatioSchema>;
