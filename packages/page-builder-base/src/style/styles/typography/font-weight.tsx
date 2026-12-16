import { useI18n } from "@hacado/i18n/client";
import { Combobox } from "@hacado/ui/combobox";
import { Bold } from "lucide-react";
import * as z from "zod";
import { StyleDefinition } from "../../types";
import {
  FontWeightSchema,
  fontWeightStyleDefinition,
} from "./font-weight.definition";

const fontWeightKeys = [
  "normal",
  "bold",
  "100",
  "200",
  "300",
  "400",
  "500",
  "600",
  "700",
  "800",
  "900",
] as const;

export const fontWeightStyle = {
  ...fontWeightStyleDefinition,

  icon: ({ className }) => <Bold className={className} />,
  defaultValue: "normal",
  renderToCSS: (value) => {
    if (!value) return null;

    return `font-weight: ${value};`;
  },
  component: ({ value, onChange }) => {
    const t = useI18n("builder");
    return (
      <Combobox
        values={fontWeightKeys.map((weight) => ({
          value: weight,
          label: (
            <span style={{ fontWeight: weight }}>
              {t(`pageBuilder.styles.fontWeight.${weight}`)}
            </span>
          ),
        }))}
        value={value}
        onItemSelect={(val) =>
          onChange(val as z.infer<typeof FontWeightSchema>)
        }
        className="w-full"
        size="sm"
      />
    );
  },
} as const satisfies StyleDefinition<typeof FontWeightSchema>;
